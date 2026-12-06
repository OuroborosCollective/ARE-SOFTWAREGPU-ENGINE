import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  LearningModel,
  LocalLearner,
  MIN_PAIRS,
  scopeKey,
  summarizeLearningModel,
  summarizeLearningProfiles,
} from "./learning.js";

test("summarizeLearningModel reports observe-only when no pairs exist", () => {
  const model = new LearningModel(3, 0, 12_000_000, null, null, 0, false);
  const metrics = summarizeLearningModel(model);
  assert.equal(metrics.active_path, "reference");
  assert.equal(metrics.evidence_state, "observe-only");
  assert.equal(metrics.reference_ms, 12);
  assert.equal(metrics.candidate_ms, null);
  assert.equal(metrics.time_saved_ms, null);
  assert.equal(metrics.improvement_pct, null);
});

test("summarizeLearningModel activates candidate after MIN_PAIRS with >10% gain", () => {
  const model = new LearningModel();
  for (let i = 0; i < MIN_PAIRS; i++) {
    model.update(10_000_000, 5_000_000, "matched");
  }
  const metrics = summarizeLearningModel(model);
  assert.equal(model.prefersCandidate(), true);
  assert.equal(metrics.active_path, "candidate");
  assert.equal(metrics.evidence_state, "verified-active");
  assert.equal(metrics.verified_pairs, 4);
  assert.equal(metrics.recent_wins_count, 4);
  assert.equal(metrics.reference_ms, 10);
  assert.equal(metrics.candidate_ms, 5);
  assert.equal(metrics.time_saved_ms, 5);
  assert.equal(metrics.improvement_pct, 50);
  assert.equal(metrics.speedup_factor, 2);
});

test("summarizeLearningModel retains reference when gain is below 10% threshold", () => {
  const model = new LearningModel();
  for (let i = 0; i < MIN_PAIRS; i++) {
    model.update(10_000_000, 9_700_000, "matched");
  }
  const metrics = summarizeLearningModel(model);
  assert.equal(model.prefersCandidate(), false);
  assert.equal(metrics.active_path, "reference");
  assert.equal(metrics.evidence_state, "verified-reference-kept");
  assert.ok(metrics.improvement_pct !== null && metrics.improvement_pct < 10);
});

test("LocalLearner blocks candidate on hash mismatch and falls back safely", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "are-learning-test-"));
  const dbPath = path.join(dir, "learning-v1.sqlite3");
  try {
    const learner = new LocalLearner(dbPath, false);
    const key = scopeKey({ stage: "raster", backend: "tiles", variant: "batch-first", width: 64 });

    const burnUs = (us: number) => {
      const end = process.hrtime.bigint() + BigInt(us * 1000);
      while (process.hrtime.bigint() < end) {
        // intentional short deterministic wait
      }
    };

    for (let i = 0; i < MIN_PAIRS; i++) {
      const { receipt } = learner.execute(
        key,
        (alt) => {
          if (!alt) burnUs(350);
          return "same-output";
        },
        (v) => v
      );
      assert.equal(receipt.outcome, "matched");
    }

    // 5th run should serve candidate
    const afterWarm = learner.execute(
      key,
      (alt) => (alt ? "fast-cand" : "slow-ref"),
      (v) => v
    );
    assert.equal(afterWarm.receipt.served, "candidate");
    assert.equal(afterWarm.result, "fast-cand");

    // Simulate a mismatch at a probe key -> must block permanently and serve reference
    const badKey = scopeKey({ stage: "raster", backend: "tiles", variant: "bad-cand", width: 64 });
    const bad = learner.execute(
      badKey,
      (alt) => (alt ? "corrupt" : "valid-ref"),
      (v) => v
    );
    assert.equal(bad.receipt.outcome, "mismatch");
    assert.equal(bad.receipt.served, "reference");
    assert.equal(bad.result, "valid-ref");
    assert.equal(bad.receipt.metrics.active_path, "blocked");
    assert.equal(bad.receipt.metrics.evidence_state, "blocked-fallback");

    const summary = summarizeLearningProfiles(learner.status());
    assert.equal(summary.total_scopes, 2);
    assert.equal(summary.blocked_scopes, 1);

    learner.close();
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
