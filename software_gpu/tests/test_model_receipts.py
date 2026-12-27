"""Canonical animated model receipt and offline learning-import regressions."""
import copy
import hashlib
import unittest

from software_gpu.research.model_learning_import import import_animated_model_receipt
from software_gpu.research.model_receipts import (
    SCHEMA, STAGE_FIELDS, TIMING_FIELDS, build_animated_model_receipt,
    canonical_bytes, sha256_bytes, validate_animated_model_receipt,
)


class TestModelReceipts(unittest.TestCase):
    def make_receipt(self):
        digest = lambda char: char * 64
        build = {"protocol": "are.model-build.v1", "source_sha256": {"model_main.cpp": digest("1")},
                 "binary_sha256": digest("2"), "flags": ["-O2", "-pthread"],
                 "compiler": "test-compiler", "diagnostics": "", "python_in_runtime": False}
        common = {
            "animated_pose_ms": 1.0, "static_pose_ms": 0.1, "triangle_prepare_ms": 2.0,
            "handoff_ms": 0.1, "render_setup_ms": 0.2, "rasterization_ms": 3.0,
            "msaa_ms": 0.4, "aa_ms": 0.5, "scheduler_binning_ms": 0.01,
            "frame_total_ms": 7.0, "render_setup_worker_work_ms": 0.2,
            "rasterization_worker_work_ms": 3.0, "msaa_worker_work_ms": 0.4,
            "aa_worker_work_ms": 0.5, "projected_triangles": 3,
            "clipped_input_triangles": 0, "culled_input_triangles": 0,
            "sample_writes": 24, "shaded_samples": 24, "texture_sample_calls": 48,
        }
        native = {
            "protocol": "are.model-probe.receipt.v2", "full_buffer_parity": True,
            "warmups": 3, "workers": 4, "repeats": 2, "triangles": 3, "vertices": 3,
            "models": 1, "materials": 1, "textures": 2, "projection": "perspective",
            "render_profile": "pbr", "lighting_profile": "legacy", "policy": "combined",
            "stage_timing_clock": "steady_clock", "stage_timing_semantics": "per-frame wall intervals",
            "baseline_total_ms": [7.0, 8.0], "candidate_total_ms": [6.0, 7.0],
            "baseline_geometry_ms": [2.0, 2.1], "candidate_geometry_ms": [2.0, 2.1],
            "baseline_render_ms": [5.0, 5.9], "candidate_render_ms": [4.0, 4.9],
            "baseline_cpu_ms": [6.0, 7.0], "candidate_cpu_ms": [5.0, 6.0],
            "baseline_frame_timings": [], "candidate_frame_timings": [],
            "baseline_frame_hashes": [], "candidate_frame_hashes": [],
        }
        for side in ("baseline", "candidate"):
            native[side + "_frame_timings"] = []
            native[side + "_frame_hashes"] = []
        for index in range(2):
            frame = dict(common, frame=index)
            native["baseline_frame_timings"].append(dict(frame, frame_total_ms=native["baseline_total_ms"][index]))
            native["candidate_frame_timings"].append(dict(frame, frame_total_ms=native["candidate_total_ms"][index]))
            hashes = {"frame": index, "rgba_sha256": digest("3"),
                      "resolved_sha256": digest("4"), "depth_sha256": digest("5"),
                      "full_buffer_parity": True}
            native["baseline_frame_hashes"].append(dict(hashes))
            native["candidate_frame_hashes"].append(dict(hashes))
        metadata = {"sha256": digest("6"), "pixels": 64, "tile": 16, "times": [0.0, 1.0],
                    "camera": {"eye": [0, 0, 4]},
                    "instances": [{"source": digest("7"), "clip": 0, "placement": [[1, 0, 0, 0]]}]}
        source_hashes = {"tools/benchmark_models.py": digest("8"), "model_receipts.py": digest("9")}
        return build_animated_model_receipt(
            case_name="animated4", source_revision="a" * 40,
            source_sha256=source_hashes, build_receipt=build,
            asset_manifest_sha256=digest("a"),
            assets=[{"alias": "mage", "file": "mage.glb", "sha256": digest("7"), "bytes": 123}],
            input_metadata=metadata, native_receipt=native,
            config={"pixels": 64, "tile": 16, "workers": 4, "policy": "combined"})

    def reseal(self, receipt):
        receipt.pop("receipt_sha256", None)
        receipt["receipt_sha256"] = sha256_bytes(canonical_bytes(receipt))
        return receipt

    def test_builder_creates_complete_versioned_receipt_and_import_rows(self):
        receipt = self.make_receipt()
        self.assertEqual(receipt["schema"], SCHEMA)
        self.assertEqual(len(receipt["measurement"]["timings"]["candidate"]["triangle_prepare_ms"]["raw_ms"]), 2)
        self.assertEqual(receipt["measurement"]["timings"]["candidate"]["total_ms"]["p95_ms"], 6.95)
        self.assertEqual(receipt["backends"]["native_cpu"]["status"], "executed")
        self.assertFalse(receipt["backends"]["vulkan_command_buffer"]["submitted"])
        imported = import_animated_model_receipt(receipt)
        self.assertEqual(len(imported["observations"]), 2)
        self.assertEqual(imported["observations"][0]["candidate_stages_ms"]["triangle_prepare_ms"], 2.0)
        self.assertFalse(imported["runtime_learning_store_mutated"])

    def test_missing_schema_and_unsupported_legacy_schema_are_explicit(self):
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_SCHEMA_VERSION_MISSING"):
            validate_animated_model_receipt({"protocol": "are.original-model-benchmark.v1"})
        old = self.make_receipt()
        old["schema"] = "are.original-model-benchmark.v1"
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_SCHEMA_VERSION_UNSUPPORTED"):
            validate_animated_model_receipt(old)
        legacy_report = {"protocol": "are.original-model-benchmark.v1", "cases": [
            {"name": "animated4", "status": "measured"}]}
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_SCHEMA_VERSION_MISSING"):
            import_animated_model_receipt(legacy_report)

    def test_missing_depth_hash_and_failed_parity_are_rejected_even_when_resealed(self):
        missing = copy.deepcopy(self.make_receipt())
        del missing["measurement"]["frames"][0]["hashes"]["candidate"]["depth_sha256"]
        self.reseal(missing)
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_FRAME_HASHES_REQUIRED"):
            validate_animated_model_receipt(missing)
        parity = copy.deepcopy(self.make_receipt())
        parity["measurement"]["frames"][0]["parity"]["depth"] = False
        self.reseal(parity)
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_PARITY_REQUIRED"):
            validate_animated_model_receipt(parity)

    def test_missing_actual_counters_and_inconsistent_frame_hashes_are_rejected(self):
        missing = copy.deepcopy(self.make_receipt())
        del missing["measurement"]["frames"][0]["counters"]["candidate"]["texture_sample_calls"]
        self.reseal(missing)
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_COUNTERS_REQUIRED"):
            validate_animated_model_receipt(missing)
        mismatch = copy.deepcopy(self.make_receipt())
        mismatch["measurement"]["frames"][0]["hashes"]["candidate"]["depth_sha256"] = "f" * 64
        self.reseal(mismatch)
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_HASH_PARITY_REQUIRED"):
            validate_animated_model_receipt(mismatch)

    def test_raw_percentile_summary_and_pipeline_hash_are_recomputed(self):
        stats = copy.deepcopy(self.make_receipt())
        stats["measurement"]["timings"]["candidate"]["total_ms"]["p95_ms"] = 999.0
        self.reseal(stats)
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_STAT_MISMATCH"):
            validate_animated_model_receipt(stats)
        pipeline = copy.deepcopy(self.make_receipt())
        pipeline["provenance"]["pipeline_material"]["binary_sha256"] = "f" * 64
        self.reseal(pipeline)
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_PIPELINE_HASH_MISMATCH"):
            validate_animated_model_receipt(pipeline)

    def test_missing_workload_and_fabricated_seed_are_rejected_after_resealing(self):
        workload = copy.deepcopy(self.make_receipt())
        del workload["workload"]["materials"]
        material = workload["provenance"]["pipeline_material"]
        workload["provenance"]["pipeline_sha256"] = sha256_bytes(canonical_bytes(material))
        self.reseal(workload)
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_WORKLOAD_INVALID:materials"):
            validate_animated_model_receipt(workload)
        seeded = copy.deepcopy(self.make_receipt())
        seeded["measurement"]["seed"] = 17
        self.reseal(seeded)
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_SEED_SEMANTICS_MISSING"):
            validate_animated_model_receipt(seeded)
        order = copy.deepcopy(self.make_receipt())
        order["measurement"]["order"]["policy"] = "uncontrolled"
        self.reseal(order)
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_ORDER_MISMATCH"):
            validate_animated_model_receipt(order)
        timing = copy.deepcopy(self.make_receipt())
        del timing["measurement"]["timing_clock"]
        self.reseal(timing)
        with self.assertRaisesRegex(ValueError, "MODEL_RECEIPT_TIMING_SEMANTICS_REQUIRED"):
            validate_animated_model_receipt(timing)


if __name__ == "__main__":
    unittest.main()
