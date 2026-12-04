"""Contract tests for the offline receipt comparator.

Receipts are synthetic schema fixtures, never evidence of renderer speed or GPU
performance. The production comparator rejects unknown provenance or mismatches.
"""
from __future__ import annotations

import copy
import hashlib
import json
import os
from pathlib import Path
import shutil
import subprocess
import sys
import tempfile
import unittest

from tools import compare_surface_plan_receipts as comparator
from tools.compare_surface_plan_receipts import (
    EvidenceRejected, REQUIRED_SOURCES, audit, compare, _percentile,
)


def receipt(revision="1" * 40):
    sources = {path: "a" * 64 for path in REQUIRED_SOURCES}
    sources["software_gpu/benchmarks/compare_tile_backends.py"] = "b" * 64
    modes = ("tiles", "plan-scalar", "plan-batch",
             "abl-noscan-scalar", "abl-noscan-batch",
             "abl-scan-scalar", "abl-scan-batch")
    samples = {mode: [float(i + 10) for i in range(15)] for mode in modes}
    return {
        "protocol": "are.surface-plan-benchmark.v1",
        "checkout": {"head": revision, "tracked_sources_clean": True},
        "benchmark_source_sha256": "a" * 64,
        "fixture_source_sha256": "b" * 64,
        "source_paths_sha256": sources,
        "python": "3.12.8",
        "numpy": "2.3.5",
        "os": "Linux-test-host",
        "environment": {
            "cpu_model": "synthetic-CPU-is-not-a-benchmark",
            "thread_env": {"OPENBLAS_NUM_THREADS": "1"},
        },
        "results": [{
            "scene": "synthetic-fixture-only",
            "scene_spec": {"kind": "fixture", "seed": 1234},
            "triangles": 8, "pixels": 64, "workers": 1,
            "repeats": 15, "byte_identical": True,
            "gpu_parity_established": False,
            "image_sha256": "c" * 64,
            "color_sha256": "d" * 64,
            "depth_sha256": "e" * 64,
            "measurement_scope": "full_cpu_draw",
            "tile_size": 32,
            "samples_ms": samples,
            "median_frame_ms": {mode: 17.0 for mode in modes},
        }],
    }


class CrossRevisionEvidenceContractTests(unittest.TestCase):
    def test_equal_comparable_receipts_are_explicitly_not_certification(self):
        a = receipt()
        b = receipt("2" * 40)
        b["source_paths_sha256"]["software_gpu/graphics/rasterizer.py"] = "d" * 64
        result = compare(a, b)
        self.assertEqual(result["status"], "COMPARABLE_OBSERVATIONS_NO_SPEEDUP_CERTIFICATION")
        self.assertFalse(result["causal_speedup_established"])
        self.assertFalse(result["independent_replay_performed"])
        self.assertTrue(result["full_frame_rgba_depth_parity"])
        self.assertFalse(result["source_provenance_verified"])
        self.assertEqual(result["measurement_scope"], "full_cpu_draw")
        self.assertEqual(len(result["results"]), 7)
        self.assertEqual(result["results"][0]["samples_baseline"], 15)

    def test_dirty_checkout_is_rejected(self):
        a = receipt()
        a["checkout"]["tracked_sources_clean"] = False
        with self.assertRaisesRegex(EvidenceRejected, "GIT_REVISION_UNVERIFIED"):
            audit(a)

    def test_unbound_revision_is_rejected(self):
        a = receipt()
        a.pop("checkout")
        with self.assertRaisesRegex(EvidenceRejected, "GIT_REVISION_UNVERIFIED"):
            audit(a)

    def test_short_samples_rejected(self):
        a = receipt()
        a["results"][0]["samples_ms"]["tiles"].pop()
        with self.assertRaisesRegex(EvidenceRejected, "TIMING_SAMPLES_INVALID"):
            audit(a)

    def test_nonfinite_sample_rejected(self):
        a = receipt()
        a["results"][0]["samples_ms"]["tiles"][0] = float("nan")
        with self.assertRaisesRegex(EvidenceRejected, "TIMING_SAMPLES_INVALID"):
            audit(a)

    def test_forged_median_rejected(self):
        a = receipt()
        a["results"][0]["median_frame_ms"]["tiles"] = 1.0
        with self.assertRaisesRegex(EvidenceRejected, "TIMING_MEDIAN_INCONSISTENT"):
            audit(a)

    def test_changed_color_or_depth_digest_rejected(self):
        a, b = receipt(), receipt("2" * 40)
        b["results"][0]["image_sha256"] = "e" * 64
        with self.assertRaisesRegex(EvidenceRejected, "SCENE_OR_FRAME_CHANGED"):
            compare(a, b)

    def test_changed_scene_definition_rejected(self):
        a, b = receipt(), receipt("2" * 40)
        b["results"][0]["scene_spec"]["seed"] = 991
        with self.assertRaisesRegex(EvidenceRejected, "SCENE_OR_FRAME_CHANGED"):
            compare(a, b)

    def test_changed_cpu_environment_rejected(self):
        a, b = receipt(), receipt("2" * 40)
        b["environment"]["thread_env"]["OPENBLAS_NUM_THREADS"] = "8"
        with self.assertRaisesRegex(EvidenceRejected, "ENVIRONMENT_OR_HARNESS_CHANGED"):
            compare(a, b)

    def test_changed_benchmark_harness_rejected(self):
        a, b = receipt(), receipt("2" * 40)
        b["benchmark_source_sha256"] = "f" * 64
        b["source_paths_sha256"]["software_gpu/benchmarks/compare_surface_plans.py"] = "f" * 64
        with self.assertRaisesRegex(EvidenceRejected, "ENVIRONMENT_OR_HARNESS_CHANGED"):
            compare(a, b)

    def test_missing_source_digest_rejected(self):
        a = receipt()
        a["source_paths_sha256"].pop("software_gpu/graphics/rasterizer.py")
        with self.assertRaisesRegex(EvidenceRejected, "SOURCE_HASHES_INVALID"):
            audit(a)

    def test_duplicate_scene_rejected(self):
        a = receipt()
        a["results"].append(copy.deepcopy(a["results"][0]))
        with self.assertRaisesRegex(EvidenceRejected, "SCENE_DUPLICATE_OR_INVALID"):
            audit(a)

    def test_percentile_interpolation(self):
        self.assertAlmostEqual(_percentile([1., 2., 3., 4., 5.], .95), 4.8)

    def test_conflicting_redundant_harness_digests_are_rejected(self):
        for key in ("benchmark_source_sha256", "fixture_source_sha256"):
            a = receipt()
            a[key] = "f" * 64
            with self.subTest(key=key), self.assertRaisesRegex(
                    EvidenceRejected, "BENCHMARK_SOURCE_CONFLICT"):
                audit(a)

    def test_changed_separate_color_and_depth_digests_are_rejected(self):
        for key in ("color_sha256", "depth_sha256"):
            a, b = receipt(), receipt("2" * 40)
            b["results"][0][key] = "f" * 64
            with self.subTest(key=key), self.assertRaisesRegex(
                    EvidenceRejected, "SCENE_OR_FRAME_CHANGED"):
                compare(a, b)

    def test_missing_separate_depth_digest_is_rejected(self):
        a = receipt()
        a["results"][0].pop("depth_sha256")
        with self.assertRaisesRegex(EvidenceRejected, "FRAME_PARITY_UNVERIFIED"):
            audit(a)

    def test_tile_size_and_scope_must_match(self):
        a, b = receipt(), receipt("2" * 40)
        b["results"][0]["tile_size"] = 16
        with self.assertRaisesRegex(EvidenceRejected, "SCENE_OR_FRAME_CHANGED"):
            compare(a, b)
        b = receipt()
        b["results"][0]["measurement_scope"] = "asset_import_and_render"
        with self.assertRaisesRegex(EvidenceRejected, "MEASUREMENT_SCOPE_INVALID"):
            audit(b)

    def test_legacy_producer_has_explicit_implicit_tile32_scope(self):
        a = receipt()
        a["results"][0].pop("tile_size")
        a["results"][0].pop("measurement_scope")
        result = compare(a, copy.deepcopy(a))
        self.assertEqual(result["results"][0]["tile_size"], 32)
        self.assertEqual(result["measurement_scope"], "full_cpu_draw")


class ReceiptFileBoundaryTests(unittest.TestCase):
    def test_duplicate_json_keys_and_nonfinite_constants_are_rejected(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "input.json"
            for raw in ('{"a":1,"a":2}', '{"nested":{"a":1,"a":2}}',
                        '{"a":NaN}', '{"a":Infinity}'):
                path.write_text(raw, encoding="utf-8")
                with self.subTest(raw=raw), self.assertRaisesRegex(
                        EvidenceRejected, "RECEIPT_JSON_INVALID"):
                    comparator._load(path)

    def test_oversize_regular_file_is_rejected_before_decode(self):
        with tempfile.TemporaryDirectory() as folder:
            path = Path(folder) / "oversize.json"
            with path.open("wb") as stream:
                stream.truncate(comparator.MAX_RECEIPT_BYTES + 1)
            with self.assertRaisesRegex(EvidenceRejected, "RECEIPT_SIZE_INVALID"):
                comparator._load(path)

    def test_cli_rejects_output_hardlink_to_input_without_changing_bytes(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder)
            before, after, out = (root / name for name in ("a.json", "b.json", "out.json"))
            raw = json.dumps(receipt()).encode()
            before.write_bytes(raw)
            after.write_bytes(raw)
            os.link(before, out)
            with self.assertRaises(SystemExit) as caught:
                comparator.main(["--baseline", str(before), "--candidate", str(after),
                                 "--output", str(out), "--repository", str(root)])
            self.assertEqual(caught.exception.code, 2)
            self.assertEqual(before.read_bytes(), raw)
            self.assertEqual(out.read_bytes(), raw)


class GitSourceBindingTests(unittest.TestCase):
    """Real temporary Git objects; schema timings remain synthetic fixtures."""

    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="are-receipt-git-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.git("init", "--quiet")
        self.git("config", "core.autocrlf", "false")
        self.sources = {}
        for relative in sorted(REQUIRED_SOURCES):
            raw = ("# fixture source, never renderer evidence: " + relative + "\nvalue = 1\n").encode()
            path = self.root / relative
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(raw)
            self.sources[relative] = raw
        self.git("add", ".")
        self.commit()

    def git(self, *args):
        return subprocess.check_output(["git", "-C", str(self.root), *args],
                                       stderr=subprocess.STDOUT, text=True).strip()

    def commit(self):
        self.git("-c", "user.name=ARE test", "-c", "user.email=test@example.invalid",
                 "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "Test source tree")

    def bound_receipt(self, crlf=False):
        item = receipt(self.git("rev-parse", "HEAD"))
        item["source_paths_sha256"] = {
            path: hashlib.sha256(raw.replace(b"\n", b"\r\n") if crlf else raw).hexdigest()
            for path, raw in self.sources.items()
        }
        item["benchmark_source_sha256"] = item["source_paths_sha256"][
            "software_gpu/benchmarks/compare_surface_plans.py"]
        item["fixture_source_sha256"] = item["source_paths_sha256"][
            "software_gpu/benchmarks/compare_tile_backends.py"]
        return item

    def test_git_blob_binding_and_crlf_materialization_are_verified(self):
        for crlf in (False, True):
            item = self.bound_receipt(crlf)
            result = compare(item, copy.deepcopy(item), repository=self.root)
            self.assertTrue(result["source_provenance_verified"])
            self.assertFalse(result["execution_provenance_verified"])
            self.assertFalse(result["independent_replay_performed"])

    def test_self_consistent_forged_source_digest_fails_git_readback(self):
        item = self.bound_receipt()
        item["source_paths_sha256"]["software_gpu/graphics/rasterizer.py"] = "f" * 64
        with self.assertRaisesRegex(EvidenceRejected, "GIT_SOURCE_MISMATCH"):
            compare(item, copy.deepcopy(item), repository=self.root)

    def test_unknown_commit_fails_git_readback(self):
        item = self.bound_receipt()
        item["checkout"]["head"] = "0" * 40
        with self.assertRaisesRegex(EvidenceRejected, "GIT_SOURCE_UNAVAILABLE"):
            compare(item, copy.deepcopy(item), repository=self.root)

    def test_git_verification_reads_historical_commit_not_current_worktree(self):
        old = self.bound_receipt()
        changed = "software_gpu/graphics/rasterizer.py"
        self.sources[changed] += b"value = 2\n"
        (self.root / changed).write_bytes(self.sources[changed])
        self.git("add", changed)
        self.commit()
        new = self.bound_receipt()
        result = compare(old, new, repository=self.root)
        self.assertTrue(result["source_provenance_verified"])
        self.assertEqual(result["changed_tracked_source_paths"], [changed])

    def test_git_replace_cannot_substitute_sources_for_claimed_original_commit(self):
        original = self.bound_receipt()
        changed = "software_gpu/graphics/rasterizer.py"
        self.sources[changed] += b"replacement_only = True\n"
        (self.root / changed).write_bytes(self.sources[changed])
        self.git("add", changed)
        self.commit()
        replacement = self.bound_receipt()
        self.git("replace", original["checkout"]["head"], replacement["checkout"]["head"])
        # Both hashes are real. The attack falsely labels B's source bytes with
        # A's commit identity; refs/replace must not change the object readback.
        replacement["checkout"]["head"] = original["checkout"]["head"]
        with self.assertRaisesRegex(EvidenceRejected, "GIT_SOURCE_MISMATCH"):
            compare(replacement, copy.deepcopy(replacement), repository=self.root)
        verified = compare(original, copy.deepcopy(original), repository=self.root)
        self.assertTrue(verified["source_provenance_verified"])

    def test_cli_checks_git_and_writes_readable_complete_result(self):
        item = self.bound_receipt()
        paths = [self.root / name for name in ("a.json", "b.json", "out.json")]
        for path in paths[:2]:
            path.write_text(json.dumps(item), encoding="utf-8")
        self.assertEqual(comparator.main([
            "--baseline", str(paths[0]), "--candidate", str(paths[1]),
            "--output", str(paths[2]), "--repository", str(self.root)]), 0)
        result = json.loads(paths[2].read_text(encoding="utf-8"))
        self.assertTrue(result["source_provenance_verified"])
        self.assertEqual(result["input_receipts_sha256"]["baseline"],
                         hashlib.sha256(paths[0].read_bytes()).hexdigest())


class RealProducerReceiptTests(unittest.TestCase):
    def test_two_real_cpu_benchmark_sessions_bind_to_their_actual_clean_sources(self):
        """Generated geometry, real CPU draws; no synthetic timing/hash fixture.

        A small isolated source snapshot lets the actual producer report a clean
        Git identity even when a developer is testing an uncommitted patch.
        These test timings are regression observations, never a published speedup.
        """
        project = Path(__file__).resolve().parents[2]
        with tempfile.TemporaryDirectory(prefix="are-real-receipt-") as folder:
            root = Path(folder)
            for package in ("software_gpu", "tools"):
                for source in (project / package).rglob("*.py"):
                    relative = source.relative_to(project)
                    if "tests" in relative.parts or "__pycache__" in relative.parts:
                        continue
                    destination = root / relative
                    destination.parent.mkdir(parents=True, exist_ok=True)
                    shutil.copyfile(source, destination)
            def git(*args):
                return subprocess.check_output(["git", "-C", str(root), *args],
                                               stderr=subprocess.STDOUT, text=True).strip()
            git("init", "--quiet")
            git("config", "core.autocrlf", "false")
            git("add", ".")
            git("-c", "user.name=ARE test", "-c", "user.email=test@example.invalid",
                "-c", "commit.gpgsign=false", "commit", "--quiet", "-m", "Actual benchmark sources")
            revision = git("rev-parse", "HEAD")
            env = dict(os.environ, PYTHONPATH=str(root), PYTHONDONTWRITEBYTECODE="1")
            observations = []
            for number in range(2):
                output = root / ("run-" + str(number))
                completed = subprocess.run([
                    sys.executable, "-m", "software_gpu.benchmarks.compare_surface_plans",
                    "--output-dir", str(output), "--scene-set", "holdout",
                    "--pixels", "32", "--workers", "1", "--repeats", "15",
                    "--max-seconds", "90"], cwd=root, env=env,
                    capture_output=True, text=True, timeout=100)
                self.assertEqual(completed.returncode, 0, completed.stderr + completed.stdout)
                observed, _ = comparator._load(output / "surface-plan-benchmark.json")
                self.assertEqual(observed["checkout"], {
                    "head": revision, "tracked_sources_clean": True})
                self.assertEqual(len(observed["results"]), 4)
                self.assertTrue(all(case["repeats"] == 15 for case in observed["results"]))
                observations.append(observed)
            result = compare(*observations, repository=root)
            self.assertTrue(result["source_provenance_verified"])
            self.assertTrue(result["full_frame_rgba_depth_parity"])
            self.assertFalse(result["independent_replay_performed"])
            self.assertFalse(result["causal_speedup_established"])
            self.assertEqual(len(result["results"]), 12)


if __name__ == "__main__":
    unittest.main()
