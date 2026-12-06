import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { DatabaseSync } from "node:sqlite";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);

export const APPLICATION_ID = 0x4152454c;
export const MIN_PAIRS = 4;
export const RECHECK_INTERVAL = 32;
export const MAX_SAMPLES = 4096;

function popcount4(mask: number): number {
  let v = mask & 15;
  let c = 0;
  while (v) {
    c += v & 1;
    v >>= 1;
  }
  return c;
}

export function defaultLearningDbPath(): string {
  const xdg = process.env.XDG_STATE_HOME || path.join(os.homedir(), ".local", "state");
  return path.join(xdg, "are-softwaregpu", "learning-v1.sqlite3");
}

export function bucket(value: number): number {
  const iv = Math.trunc(value);
  if (iv <= 0) return 0;
  return 1 << Math.floor(Math.log2(iv));
}

export function smooth(previous: number | null, sample: number): number {
  return previous === null ? sample : previous + 0.25 * (sample - previous);
}

const fileHashCache = new Map<string, string>();

export function implementationId(...paths: string[]): string {
  const digest = crypto.createHash("sha256");
  for (const p of [__filename, ...paths]) {
    const resolved = path.resolve(p);
    const stat = fs.statSync(resolved);
    const cacheKey = `${resolved}:${stat.size}:${stat.mtimeMs}`;
    let fileHex = fileHashCache.get(cacheKey);
    if (!fileHex) {
      fileHex = crypto.createHash("sha256").update(fs.readFileSync(resolved)).digest("hex");
      if (fileHashCache.size > 128) fileHashCache.clear();
      fileHashCache.set(cacheKey, fileHex);
    }
    digest.update(Buffer.from(fileHex, "hex"));
  }
  return digest.digest("hex");
}

let cachedHostId: string | null = null;

function hostId(): string {
  if (cachedHostId) return cachedHostId;
  const cpuModel = os.cpus()[0]?.model ?? "unknown";
  const identity = JSON.stringify([
    os.hostname(),
    os.platform(),
    os.arch(),
    process.version,
    cpuModel,
  ]);
  cachedHostId = crypto.createHash("sha256").update(identity).digest("hex").slice(0, 20);
  return cachedHostId;
}

export function scopeKey(fields: Record<string, unknown>): string {
  const full: Record<string, unknown> = {
    ...fields,
    host: hostId(),
    cpu_count: Math.max(1, os.cpus().length || 1),
  };
  const ordered: Record<string, unknown> = {};
  for (const key of Object.keys(full).sort()) {
    ordered[key] = full[key];
  }
  return JSON.stringify(ordered);
}

export class LearningModel {
  runs: number;
  pairs: number;
  reference_ns: number | null;
  candidate_ns: number | null;
  log_gain: number | null;
  recent_wins: number;
  blocked: boolean;

  constructor(
    runs = 0,
    pairs = 0,
    reference_ns: number | null = null,
    candidate_ns: number | null = null,
    log_gain: number | null = null,
    recent_wins = 0,
    blocked = false
  ) {
    this.runs = runs;
    this.pairs = pairs;
    this.reference_ns = reference_ns;
    this.candidate_ns = candidate_ns;
    this.log_gain = log_gain;
    this.recent_wins = recent_wins;
    this.blocked = Boolean(blocked);
  }

  update(referenceNs: number | null, candidateNs: number | null, outcome: string): void {
    this.runs += 1;
    if (referenceNs !== null) {
      this.reference_ns = smooth(this.reference_ns, referenceNs);
    }
    if (outcome === "candidate-error" || outcome === "mismatch") {
      this.blocked = true;
      return;
    }
    if (candidateNs !== null) {
      this.candidate_ns = smooth(this.candidate_ns, candidateNs);
    }
    if (outcome === "matched" && referenceNs !== null && candidateNs !== null && candidateNs > 0) {
      this.pairs += 1;
      const gain = Math.log(referenceNs / candidateNs);
      const bounded = Math.max(-Math.log(4), Math.min(Math.log(4), gain));
      this.log_gain = smooth(this.log_gain, bounded);
      this.recent_wins = ((this.recent_wins << 1) | (candidateNs < referenceNs ? 1 : 0)) & 15;
    }
  }

  prefersCandidate(): boolean {
    return (
      !this.blocked &&
      this.pairs >= MIN_PAIRS &&
      popcount4(this.recent_wins) >= 3 &&
      this.log_gain !== null &&
      this.log_gain > Math.log(1.1) &&
      this.candidate_ns !== null &&
      this.reference_ns !== null &&
      this.candidate_ns < this.reference_ns
    );
  }
}

export interface LearningMetrics {
  active_path: "candidate" | "reference" | "blocked";
  evidence_state:
    | "verified-active"
    | "blocked-fallback"
    | "probing"
    | "verified-reference-kept"
    | "observe-only";
  verified_pairs: number;
  min_pairs: number;
  recent_wins_count: number;
  gain_threshold_pct: number;
  reference_ms: number | null;
  candidate_ms: number | null;
  time_saved_ms: number | null;
  improvement_pct: number | null;
  speedup_factor: number | null;
}

function roundMetric(value: number, digits = 3): number {
  const scale = 10 ** digits;
  return Math.round(value * scale) / scale;
}

export function summarizeLearningModel(model: LearningModel): LearningMetrics {
  const prefersCandidate = model.prefersCandidate();
  const activePath: LearningMetrics["active_path"] = model.blocked
    ? "blocked"
    : prefersCandidate
      ? "candidate"
      : "reference";

  let evidenceState: LearningMetrics["evidence_state"] = "observe-only";
  if (model.blocked) {
    evidenceState = "blocked-fallback";
  } else if (prefersCandidate) {
    evidenceState = "verified-active";
  } else if (model.pairs >= MIN_PAIRS) {
    evidenceState = "verified-reference-kept";
  } else if (model.pairs > 0) {
    evidenceState = "probing";
  }

  const refMs =
    model.reference_ns !== null && Number.isFinite(model.reference_ns)
      ? roundMetric(model.reference_ns / 1e6, 3)
      : null;
  const candMs =
    model.candidate_ns !== null && Number.isFinite(model.candidate_ns)
      ? roundMetric(model.candidate_ns / 1e6, 3)
      : null;

  let timeSavedMs: number | null = null;
  let improvementPct: number | null = null;
  let speedupFactor: number | null = null;

  if (
    model.pairs > 0 &&
    model.reference_ns !== null &&
    model.candidate_ns !== null &&
    model.reference_ns > 0 &&
    model.candidate_ns > 0
  ) {
    timeSavedMs = roundMetric((model.reference_ns - model.candidate_ns) / 1e6, 3);
    improvementPct = roundMetric(
      ((model.reference_ns - model.candidate_ns) / model.reference_ns) * 100,
      1
    );
    speedupFactor = roundMetric(model.reference_ns / model.candidate_ns, 2);
  }

  return {
    active_path: activePath,
    evidence_state: evidenceState,
    verified_pairs: model.pairs,
    min_pairs: MIN_PAIRS,
    recent_wins_count: popcount4(model.recent_wins),
    gain_threshold_pct: 10,
    reference_ms: refMs,
    candidate_ms: candMs,
    time_saved_ms: timeSavedMs,
    improvement_pct: improvementPct,
    speedup_factor: speedupFactor,
  };
}

export interface LearningStatusSummary {
  total_scopes: number;
  total_runs: number;
  total_pairs: number;
  candidate_active_scopes: number;
  verified_reference_scopes: number;
  probing_scopes: number;
  observe_only_scopes: number;
  blocked_scopes: number;
  best_improvement_pct: number | null;
  best_time_saved_ms: number | null;
  best_scope_label: string | null;
}

export function summarizeLearningProfiles(
  profiles: Array<Record<string, unknown>>
): LearningStatusSummary {
  let totalRuns = 0;
  let totalPairs = 0;
  let candidateActive = 0;
  let verifiedReference = 0;
  let probing = 0;
  let observeOnly = 0;
  let blocked = 0;
  let bestPct: number | null = null;
  let bestSavedMs: number | null = null;
  let bestLabel: string | null = null;

  for (const profile of profiles) {
    totalRuns += Number(profile.runs || 0);
    totalPairs += Number(profile.pairs || 0);
    const metrics = profile.metrics as LearningMetrics | undefined;
    const scope = (profile.scope || {}) as Record<string, unknown>;
    if (!metrics) continue;

    switch (metrics.evidence_state) {
      case "verified-active":
        candidateActive += 1;
        break;
      case "blocked-fallback":
        blocked += 1;
        break;
      case "probing":
        probing += 1;
        break;
      case "verified-reference-kept":
        verifiedReference += 1;
        break;
      case "observe-only":
        observeOnly += 1;
        break;
    }

    if (
      metrics.evidence_state === "verified-active" &&
      metrics.improvement_pct !== null &&
      metrics.time_saved_ms !== null
    ) {
      if (bestPct === null || metrics.improvement_pct > bestPct) {
        bestPct = metrics.improvement_pct;
        bestSavedMs = metrics.time_saved_ms;
        const stage = String(scope.stage || "raster");
        const backend = scope.backend ? String(scope.backend) : stage;
        const width = scope.width ? `${scope.width}px` : "";
        bestLabel = width ? `${backend} (${width})` : backend;
      }
    }
  }

  return {
    total_scopes: profiles.length,
    total_runs: totalRuns,
    total_pairs: totalPairs,
    candidate_active_scopes: candidateActive,
    verified_reference_scopes: verifiedReference,
    probing_scopes: probing,
    observe_only_scopes: observeOnly,
    blocked_scopes: blocked,
    best_improvement_pct: bestPct,
    best_time_saved_ms: bestSavedMs,
    best_scope_label: bestLabel,
  };
}

export interface LearningReceipt {
  scope: Record<string, unknown>;
  outcome: string;
  served: "reference" | "candidate";
  sample_id?: number;
  reference_ns: number | null;
  candidate_ns: number | null;
  metrics: LearningMetrics;
  model: {
    runs: number;
    pairs: number;
    reference_ns: number | null;
    candidate_ns: number | null;
    log_gain: number | null;
    recent_wins: number;
    blocked: boolean;
    preferred: "candidate" | "reference";
  };
}

export class LocalLearner {
  readonly dbPath: string;
  readonly applyOnly: boolean;
  private readonly applyBlocked = new Set<string>();
  private readonly db: DatabaseSync;

  constructor(dbPath: string, applyOnly = false) {
    this.dbPath = path.resolve(dbPath);
    this.applyOnly = applyOnly;

    if (applyOnly) {
      this.db = new DatabaseSync(this.dbPath, { readOnly: true });
      const appId = Number((this.db.prepare("PRAGMA application_id").get() as Record<string, unknown>).application_id);
      const userVer = Number((this.db.prepare("PRAGMA user_version").get() as Record<string, unknown>).user_version);
      if (appId !== APPLICATION_ID || userVer !== 1) {
        this.db.close();
        throw new Error("Unrecognized ARE learning database");
      }
      return;
    }

    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true, mode: 0o700 });
    this.db = new DatabaseSync(this.dbPath);
    this.db.exec("PRAGMA busy_timeout = 2000; PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL;");

    const appId = Number((this.db.prepare("PRAGMA application_id").get() as Record<string, unknown>).application_id);
    const userVer = Number((this.db.prepare("PRAGMA user_version").get() as Record<string, unknown>).user_version);

    if (appId === APPLICATION_ID && userVer === 1) {
      return;
    }
    const existingTable = this.db.prepare("SELECT 1 FROM sqlite_master LIMIT 1").get();
    if (appId !== 0 || userVer !== 0 || existingTable) {
      this.db.close();
      throw new Error("Unrecognized ARE learning database");
    }

    this.db.exec(`
      BEGIN IMMEDIATE;
      CREATE TABLE models (
        scope TEXT PRIMARY KEY,
        runs INTEGER,
        pairs INTEGER,
        reference_ns REAL,
        candidate_ns REAL,
        log_gain REAL,
        recent_wins INTEGER,
        blocked INTEGER
      );
      CREATE TABLE samples (
        id INTEGER PRIMARY KEY,
        scope TEXT,
        outcome TEXT,
        served TEXT,
        reference_ns INTEGER,
        candidate_ns INTEGER,
        reference_hash TEXT,
        candidate_hash TEXT
      );
      CREATE INDEX samples_scope ON samples(scope);
      PRAGMA application_id = ${APPLICATION_ID};
      PRAGMA user_version = 1;
      COMMIT;
    `);
  }

  private getModel(key: string): LearningModel {
    const row = this.db
      .prepare(
        "SELECT runs, pairs, reference_ns, candidate_ns, log_gain, recent_wins, blocked FROM models WHERE scope = ?"
      )
      .get(key) as
      | {
          runs: number;
          pairs: number;
          reference_ns: number | null;
          candidate_ns: number | null;
          log_gain: number | null;
          recent_wins: number;
          blocked: number;
        }
      | undefined;
    if (!row) return new LearningModel();
    return new LearningModel(
      row.runs,
      row.pairs,
      row.reference_ns,
      row.candidate_ns,
      row.log_gain,
      row.recent_wins,
      Boolean(row.blocked)
    );
  }

  private recordSample(
    key: string,
    outcome: string,
    served: "reference" | "candidate",
    refNs: number | null,
    candNs: number | null,
    refHash: string | null,
    candHash: string | null
  ): { sampleId: number; model: LearningModel } {
    this.db.exec("BEGIN IMMEDIATE");
    try {
      const current = this.getModel(key);
      current.update(refNs, candNs, outcome);

      this.db
        .prepare(
          `INSERT OR REPLACE INTO models (scope, runs, pairs, reference_ns, candidate_ns, log_gain, recent_wins, blocked)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`
        )
        .run(
          key,
          current.runs,
          current.pairs,
          current.reference_ns,
          current.candidate_ns,
          current.log_gain,
          current.recent_wins,
          current.blocked ? 1 : 0
        );

      const info = this.db
        .prepare(
          `INSERT INTO samples (scope, outcome, served, reference_ns, candidate_ns, reference_hash, candidate_hash)
           VALUES (?, ?, ?, ?, ?, ?, ?)`
        )
        .run(key, outcome, served, refNs, candNs, refHash, candHash);

      const lastId = Number(info.lastInsertRowid);
      const expired = lastId - MAX_SAMPLES;
      if (expired > 0) {
        const old = this.db
          .prepare("SELECT scope FROM samples WHERE id = ?")
          .get(expired) as { scope: string } | undefined;
        this.db.prepare("DELETE FROM samples WHERE id <= ?").run(expired);
        if (old) {
          this.db
            .prepare(
              "DELETE FROM models WHERE scope = ? AND NOT EXISTS (SELECT 1 FROM samples WHERE scope = ?)"
            )
            .run(old.scope, old.scope);
        }
      }

      this.db.exec("COMMIT");
      return { sampleId: lastId, model: current };
    } catch (err) {
      try {
        this.db.exec("ROLLBACK");
      } catch {
        // Ignore secondary rollback failure when transaction already aborted.
      }
      throw err;
    }
  }

  execute<T>(
    key: string,
    run: (alternative: boolean) => T,
    fingerprint?: (output: T) => string,
    publish?: (output: T) => void
  ): { result: T; receipt: LearningReceipt } {
    let model: LearningModel;
    try {
      model = this.getModel(key);
    } catch {
      const refStart = process.hrtime.bigint();
      const result = run(false);
      const refElapsed = Math.max(1, Number(process.hrtime.bigint() - refStart));
      if (publish) {
        publish(result);
      }
      const emptyModel = new LearningModel();
      return {
        result,
        receipt: {
          scope: JSON.parse(key) as Record<string, unknown>,
          outcome: "store-unavailable",
          served: "reference",
          reference_ns: refElapsed,
          candidate_ns: null,
          metrics: summarizeLearningModel(emptyModel),
          model: {
            runs: 0,
            pairs: 0,
            reference_ns: null,
            candidate_ns: null,
            log_gain: null,
            recent_wins: 0,
            blocked: false,
            preferred: "reference",
          },
        },
      };
    }

    let refNs: number | null = null;
    let candNs: number | null = null;
    let refHash: string | null = null;
    let candHash: string | null = null;

    const timed = (alternative: boolean): T => {
      const start = process.hrtime.bigint();
      const out = run(alternative);
      const elapsed = Math.max(1, Number(process.hrtime.bigint() - start));
      if (alternative) {
        candNs = elapsed;
      } else {
        refNs = elapsed;
      }
      return out;
    };

    const probe =
      !this.applyOnly &&
      fingerprint !== undefined &&
      !model.blocked &&
      (model.pairs < MIN_PAIRS || model.runs % RECHECK_INTERVAL === 0);

    let useCandidate =
      fingerprint !== undefined &&
      !probe &&
      !this.applyBlocked.has(key) &&
      model.prefersCandidate();

    let outcome = fingerprint !== undefined ? "single" : "observe";
    let reference: T | undefined;
    let hasReference = false;

    if (probe && model.pairs % 2 === 0) {
      reference = timed(false);
      hasReference = true;
    }

    let candidate: T | undefined;
    if (probe || useCandidate) {
      try {
        candidate = timed(true);
        if (probe && fingerprint) {
          candHash = fingerprint(candidate);
        }
      } catch {
        outcome = "candidate-error";
        if (this.applyOnly) {
          this.applyBlocked.add(key);
        }
        useCandidate = false;
      }
    }

    let result: T;
    if (useCandidate && candidate !== undefined) {
      result = candidate;
    } else {
      result = hasReference ? (reference as T) : timed(false);
      if (probe && outcome !== "candidate-error" && fingerprint) {
        refHash = fingerprint(result);
        outcome = refHash === candHash ? "matched" : "mismatch";
      }
    }

    if (publish) {
      publish(result);
    }

    const served: "reference" | "candidate" = useCandidate ? "candidate" : "reference";
    let updatedModel = model;
    let sampleId: number | undefined;

    if (this.applyOnly) {
      if (outcome !== "candidate-error") {
        outcome = useCandidate ? "applied" : "fixed";
      }
    } else {
      try {
        const rec = this.recordSample(key, outcome, served, refNs, candNs, refHash, candHash);
        sampleId = rec.sampleId;
        updatedModel = rec.model;
      } catch {
        // Keep served result even if SQLite write encounters transient contention.
      }
    }

    return {
      result,
      receipt: {
        scope: JSON.parse(key) as Record<string, unknown>,
        outcome,
        served,
        ...(sampleId !== undefined ? { sample_id: sampleId } : {}),
        reference_ns: refNs,
        candidate_ns: candNs,
        metrics: summarizeLearningModel(updatedModel),
        model: {
          runs: updatedModel.runs,
          pairs: updatedModel.pairs,
          reference_ns: updatedModel.reference_ns,
          candidate_ns: updatedModel.candidate_ns,
          log_gain: updatedModel.log_gain,
          recent_wins: updatedModel.recent_wins,
          blocked: updatedModel.blocked,
          preferred: updatedModel.prefersCandidate() ? "candidate" : "reference",
        },
      },
    };
  }

  status(): Record<string, unknown>[] {
    const rows = this.db
      .prepare(
        "SELECT scope, runs, pairs, reference_ns, candidate_ns, log_gain, recent_wins, blocked FROM models ORDER BY scope"
      )
      .all() as {
      scope: string;
      runs: number;
      pairs: number;
      reference_ns: number | null;
      candidate_ns: number | null;
      log_gain: number | null;
      recent_wins: number;
      blocked: number;
    }[];

    return rows.map((row) => {
      const m = new LearningModel(
        row.runs,
        row.pairs,
        row.reference_ns,
        row.candidate_ns,
        row.log_gain,
        row.recent_wins,
        Boolean(row.blocked)
      );
      return {
        scope: JSON.parse(row.scope) as Record<string, unknown>,
        runs: m.runs,
        pairs: m.pairs,
        reference_ns: m.reference_ns,
        candidate_ns: m.candidate_ns,
        log_gain: m.log_gain,
        recent_wins: m.recent_wins,
        blocked: m.blocked,
        preferred: m.prefersCandidate() ? "candidate" : "reference",
        metrics: summarizeLearningModel(m),
      };
    });
  }

  close(): void {
    try {
      this.db.close();
    } catch {
      // Ignore double-close.
    }
  }

  samples(limit = 50): Record<string, unknown>[] {
    const capped = Math.max(0, Math.min(Math.trunc(limit), MAX_SAMPLES));
    return this.db
      .prepare("SELECT * FROM samples ORDER BY id DESC LIMIT ?")
      .all(capped) as Record<string, unknown>[];
  }
}

let cachedLearner: LocalLearner | null | undefined;

export function configuredLearner(): LocalLearner | null {
  if (cachedLearner !== undefined) return cachedLearner;
  const setting = process.env.ARE_LEARNING_DB;
  if (setting === "off") {
    cachedLearner = null;
    return null;
  }
  const dbPath = setting ? setting : defaultLearningDbPath();
  const applyOnly = process.env.ARE_REFINEMENT_MODE === "apply";
  try {
    if (applyOnly && !fs.existsSync(dbPath)) {
      cachedLearner = null;
      return null;
    }
    cachedLearner = new LocalLearner(dbPath, applyOnly);
    return cachedLearner;
  } catch (err) {
    console.warn("ARE learning disabled:", err);
    cachedLearner = null;
    return null;
  }
}

export function measuredBytes(
  stage: string,
  width: number,
  height: number,
  sourceSize: number,
  reference: () => Buffer,
  candidate: () => Buffer,
  sourcePath: string
): { bytes: Buffer; receipt: LearningReceipt | null } {
  const learner = configuredLearner();
  if (!learner) {
    return { bytes: reference(), receipt: null };
  }
  const key = scopeKey({
    stage,
    implementation: implementationId(sourcePath),
    width: bucket(width),
    height: bucket(height),
    source_bytes: bucket(sourceSize),
    variant: "whole-output-bytes-v1",
  });
  const { result, receipt } = learner.execute(
    key,
    (alternative) => (alternative ? candidate() : reference()),
    (output) => crypto.createHash("sha256").update(output).digest("hex")
  );
  return { bytes: result, receipt };
}
