"""Real GLB files and the actual C++ renderer exercise benchmark boundaries.

Generated inputs are explicitly test fixtures, never independent model evidence.
No renderer, filesystem, digest, clock or subprocess is mocked.
"""
from __future__ import annotations

import hashlib
import json
import os
from pathlib import Path
import tempfile
import unittest
from contextlib import redirect_stderr
from io import StringIO

from software_gpu.benchmarks.benchmark_asset_pipeline import (
    benchmark_asset, main, validate_options, verify_source,
)
from software_gpu.tests.fixtures.glb_resource_fixture import make_resource_glb


class AssetPipelineBenchmarkTests(unittest.TestCase):
    def setUp(self):
        self.temp = tempfile.TemporaryDirectory(prefix="are-pipeline-test-")
        self.addCleanup(self.temp.cleanup)
        self.root = Path(self.temp.name)
        self.path = self.root / "generated.glb"
        raw = make_resource_glb(1, bin_bytes=4096)
        self.path.write_bytes(raw)
        self.entry = {"sha256": hashlib.sha256(raw).hexdigest(), "bytes": len(raw)}

    def test_rejects_short_runs_and_unbounded_or_ambiguous_options(self):
        good = dict(repeats=15, pixels=32, workers=1, tile_size=16,
                    sample_time=0., clip_index=None, render_profile="diagnostic",
                    asset_class="generated_glb_fixture", max_seconds=120)
        validate_options(**good)
        for key, value in (("repeats", 14), ("repeats", 31), ("repeats", True),
                           ("pixels", 1024), ("workers", "auto"), ("workers", 0),
                           ("tile_size", 8), ("tile_size", 128),
                           ("sample_time", float("nan")), ("sample_time", -1),
                           ("clip_index", -1), ("clip_index", True),
                           ("grid_segments", 0), ("grid_segments", 257), ("grid_segments", True),
                           ("asset_class", "original_owner_asset_unverified"),
                           ("render_profile", "mock"), ("max_seconds", 0)):
            args = dict(good, **{key: value})
            with self.subTest(key=key, value=value), self.assertRaises(ValueError):
                validate_options(**args)

    def test_file_identity_is_checked_against_actual_bytes(self):
        verify_source(self.path, self.entry)
        for key, value in (("sha256", "0" * 64), ("bytes", self.entry["bytes"] + 4),
                           ("bytes", True), ("sha256", "not-a-hash")):
            with self.subTest(key=key), self.assertRaises(ValueError):
                verify_source(self.path, dict(self.entry, **{key: value}))
        self.path.write_bytes(self.path.read_bytes()[:-4])
        with self.assertRaises(ValueError):
            verify_source(self.path, self.entry)

    def test_other_formats_are_not_silently_reported_as_glb(self):
        path = self.root / "model.fbx"
        path.write_bytes(self.path.read_bytes())
        with self.assertRaisesRegex(ValueError, "GLB_ONLY"):
            verify_source(path, self.entry)

    def test_cli_cannot_replace_input_even_through_a_hardlink(self):
        alias = self.root / "receipt.json"
        os.link(self.path, alias)
        for output in (self.path, alias):
            with self.subTest(output=output), redirect_stderr(StringIO()):
                with self.assertRaises(SystemExit) as failure:
                    main(["--asset", str(self.path), "--sha256", self.entry["sha256"],
                          "--asset-bytes", str(self.entry["bytes"]), "--output", str(output)])
                self.assertEqual(failure.exception.code, 2)
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(), self.entry["sha256"])

    def test_nonempty_work_directory_is_preserved(self):
        work = self.root / "work"
        work.mkdir()
        existing = work / "existing.txt"
        existing.write_text("existing data", encoding="utf-8")
        with self.assertRaisesRegex(ValueError, "WORKDIR_NOT_EMPTY"):
            benchmark_asset(self.path, self.entry, work)
        self.assertEqual(existing.read_text(encoding="utf-8"), "existing data")

    def test_grid_configuration_requires_bounded_generated_fixture(self):
        output = self.root / "receipt.json"
        for args in (
            ["--generated-fixture", "--grid-segments", "0"],
            ["--generated-fixture", "--grid-segments", "257"],
            ["--asset", str(self.path), "--sha256", self.entry["sha256"],
             "--asset-bytes", str(self.entry["bytes"]), "--grid-segments", "4"],
        ):
            with self.subTest(args=args), redirect_stderr(StringIO()):
                with self.assertRaises(SystemExit) as failure:
                    main([*args, "--output", str(output)])
                self.assertEqual(failure.exception.code, 2)
        self.assertFalse(output.exists())

    def test_real_native_grid_fixture_cli_binds_generator_and_geometry(self):
        output = self.root / "grid-receipt.json"
        self.assertEqual(main([
            "--generated-fixture", "--grid-segments", "4", "--output", str(output),
            "--repeats", "15", "--pixels", "32", "--workers", "2", "--tile-size", "16",
            "--max-seconds", "180",
        ]), 0)
        report = json.loads(output.read_text(encoding="utf-8"))
        self.assertEqual(report["input"]["asset_class"], "generated_glb_fixture")
        self.assertEqual(report["input"]["triangles"], 32)
        self.assertEqual(report["input"]["vertices"], 25)
        self.assertEqual(report["config"]["grid_segments"], 4)
        generator = "software_gpu/tests/test_single_origin_glb_stress.py"
        self.assertIn(generator, report["source_paths_sha256"])
        source = Path(__file__).resolve().parents[2] / generator
        self.assertEqual(report["source_paths_sha256"][generator],
                         hashlib.sha256(source.read_bytes()).hexdigest())
        self.assertFalse(report["independent_asset_evidence"])
        self.assertTrue(report["full_buffer_replay_parity"])
        self.assertEqual(report["statistics_ms"]["checked_pipeline"]["n"], 15)
        self.assertTrue(all(row["native_receipt"]["sample_writes"][0] > 0
                            for row in report["samples"]))

    def test_real_native_pipeline_replays_fifteen_complete_invocations(self):
        output = self.root / "receipt.json"
        self.assertEqual(main([
            "--generated-fixture", "--output", str(output), "--repeats", "15",
            "--pixels", "32", "--workers", "2", "--tile-size", "16",
            "--max-seconds", "180",
        ]), 0)
        report = json.loads(output.read_text(encoding="utf-8"))
        self.assertEqual(report["protocol"], "are.asset-pipeline-benchmark.v1")
        self.assertEqual(report["input"]["sha256"], self.entry["sha256"])
        self.assertEqual(report["input"]["asset_class"], "generated_glb_fixture")
        self.assertFalse(report["independent_asset_evidence"])
        self.assertFalse(report["hardware_gpu_submitted"])
        self.assertFalse(report["single_frame_end_to_end_latency"])
        self.assertEqual(report["native_process_state"], "fresh_process_per_invocation")
        self.assertIn("uncontrolled", report["io_cache_semantics"])
        self.assertEqual(report["repeats"], 15)
        self.assertEqual(len(report["samples"]), 15)
        self.assertTrue(report["full_buffer_replay_parity"])
        self.assertTrue(report["source_hashes_unchanged"])
        self.assertFalse(report["build"]["python_in_runtime"])
        self.assertEqual(len(report["build"]["binary_sha256"]), 64)
        self.assertGreater(report["input"]["triangles"], 0)
        expected = report["reference_output"]
        for sample in report["samples"]:
            self.assertEqual(sample["output_digests"], expected)
            self.assertEqual(sample["request_sha256"], report["request_sha256"])
            self.assertTrue(sample["native_receipt"]["full_buffer_parity"])
            self.assertGreater(sample["native_receipt"]["sample_writes"][0], 0)
            self.assertEqual(sample["native_receipt"]["workers"], 2)
            self.assertEqual(sample["native_receipt"]["warmups"], 3)
            durations = sample["wall_ms"]
            for name in ("import", "encode", "native_process_and_decode", "readback",
                         "checked_pipeline", "release_gc", "cycle_with_release"):
                self.assertGreaterEqual(durations[name], 0.)
            components = sum(durations[name] for name in
                             ("import", "encode", "native_process_and_decode", "readback"))
            # Nanosecond integer intervals telescope exactly; conversion to
            # separate millisecond floats can introduce sub-nanosecond rounding.
            self.assertAlmostEqual(durations["checked_pipeline"], components, delta=1e-6)
            self.assertGreaterEqual(durations["cycle_with_release"], durations["checked_pipeline"])
        self.assertEqual(report["statistics_ms"]["checked_pipeline"]["n"], 15)
        self.assertEqual(report["statistics_native_ms"]["candidate_total_ms"]["n"], 15)
        self.assertEqual(hashlib.sha256(self.path.read_bytes()).hexdigest(), self.entry["sha256"])


if __name__ == "__main__":
    unittest.main()
