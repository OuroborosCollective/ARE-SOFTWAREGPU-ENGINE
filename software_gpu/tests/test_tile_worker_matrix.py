"""Real draw tests for the generated tile/worker stress matrix, not asset evidence."""
import json
from pathlib import Path
import tempfile
import unittest

from software_gpu.benchmarks import compare_surface_plans as surface
from software_gpu.benchmarks.compare_tile_backends import make_fixture


class TileWorkerMatrixTests(unittest.TestCase):
    def test_requested_tile_size_changes_binning_not_color_or_depth(self):
        mesh, faces = make_fixture(3, .7)
        small = surface.measure_scene("tile-test", mesh, faces, 32, 1, 1,
                                      ablation=True, tile_size=8)
        large = surface.measure_scene("tile-test", mesh, faces, 32, 2, 1,
                                      ablation=True, tile_size=32)
        self.assertEqual(small["tile_size"], 8)
        self.assertEqual(large["tile_size"], 32)
        self.assertGreater(small["plans"]["abl-noscan-batch"]["tile_count"],
                           large["plans"]["abl-noscan-batch"]["tile_count"])
        for key in ("image_sha256", "color_sha256", "depth_sha256"):
            self.assertEqual(small[key], large[key])
        self.assertEqual(small["measurement_scope"], "full_cpu_draw")

    def test_matrix_checks_every_worker_tile_and_ablation_frame(self):
        from software_gpu.benchmarks.benchmark_tile_workers import run_matrix
        report = run_matrix(pixels=32, workers=(1, 2), tile_sizes=(8, 32),
                            repeats=1, scenes=("clustered",))
        self.assertEqual(len(report["results"]), 4)
        self.assertFalse(report["performance_sample_count_sufficient"])
        self.assertTrue(report["cross_configuration_rgba_depth_parity"])
        self.assertFalse(report["automatic_activation"])
        for row in report["results"]:
            self.assertEqual(len(row["samples_ms"]), 8)
            self.assertTrue(all(len(samples) == 1 for samples in row["samples_ms"].values()))
            load = row["bin_load"]
            self.assertEqual(sum(load["candidate_pairs_per_tile"]), load["candidate_pairs"])
            self.assertEqual(len(load["candidate_pairs_per_tile"]), load["nonempty_tiles"])
            self.assertEqual(sum(load["candidate_pairs_per_group"]), load["candidate_pairs"])
            self.assertFalse(load["worker_execution_time_measured"])

    def test_workload_and_configuration_are_bounded(self):
        from software_gpu.benchmarks.benchmark_tile_workers import run_matrix
        for change in ({"workers": (0,)}, {"workers": (1, 1)}, {"tile_sizes": (0,)},
                       {"pixels": 0}, {"repeats": 0}, {"scenes": ("missing",)},
                       {"workers": (True,)}, {"max_seconds": float("nan")}):
            with self.subTest(change=change), self.assertRaises(ValueError):
                run_matrix(**change)

    def test_cli_writes_only_a_completed_real_measurement(self):
        from software_gpu.benchmarks.benchmark_tile_workers import main
        with tempfile.TemporaryDirectory() as folder:
            output = Path(folder) / "matrix.json"
            main(["--output", str(output), "--pixels", "32", "--workers", "1",
                  "--tile-sizes", "16", "--scenes", "clustered", "--repeats", "15"])
            report = json.loads(output.read_text())
            self.assertTrue(report["performance_sample_count_sufficient"])
            self.assertEqual(report["measurement_scope"], "full_cpu_draw_excluding_clear_and_asset_io")
            self.assertEqual(report["results"][0]["repeats"], 15)
            self.assertEqual(report["io_cache_semantics"], "no_asset_io_in_measured_draw")
            self.assertIn("software_gpu/graphics/tile_backend.py", report["source_paths_sha256"])


if __name__ == "__main__":
    unittest.main()
