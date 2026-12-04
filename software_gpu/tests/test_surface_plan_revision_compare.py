"""Contract tests for the offline receipt comparator.

Receipts are synthetic schema fixtures, never evidence of renderer speed or GPU
performance. The production comparator rejects unknown provenance or mismatches.
"""
from __future__ import annotations

import copy
import unittest

from tools.compare_surface_plan_receipts import (
    EvidenceRejected, REQUIRED_SOURCES, audit, compare, _percentile,
)


def receipt(revision="1" * 40):
    sources = {path: "a" * 64 for path in REQUIRED_SOURCES}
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


if __name__ == "__main__":
    unittest.main()
