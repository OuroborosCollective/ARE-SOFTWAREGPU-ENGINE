"""Real draw tests for the generated tile/worker stress matrix, not asset evidence."""
from contextlib import closing, contextmanager
import json
import os
from pathlib import Path
import sqlite3
import tempfile
import unittest

from software_gpu.benchmarks import compare_surface_plans as surface
from software_gpu.benchmarks.compare_tile_backends import make_fixture
from software_gpu.learning import LocalLearner, configured_learner, default_db


@contextmanager
def real_default_learning_store(setting=None):
    """A real isolated SQLite database and actual process configuration, not mocks."""
    names = ("XDG_STATE_HOME", "ARE_LEARNING_DB", "ARE_REFINEMENT_MODE")
    before = {name: os.environ.get(name) for name in names}
    with tempfile.TemporaryDirectory(prefix="are-matrix-learning-") as directory:
        try:
            os.environ["XDG_STATE_HOME"] = directory
            os.environ.pop("ARE_REFINEMENT_MODE", None)
            if setting is None:
                os.environ.pop("ARE_LEARNING_DB", None)
            else:
                os.environ["ARE_LEARNING_DB"] = setting
            learner = LocalLearner(default_db())
            yield learner
        finally:
            for name, value in before.items():
                if value is None:
                    os.environ.pop(name, None)
                else:
                    os.environ[name] = value


def sqlite_schema(learner):
    with closing(sqlite3.connect(learner.path)) as connection:
        return connection.execute(
            "SELECT type,name,tbl_name,sql FROM sqlite_master ORDER BY type,name"
        ).fetchall()


class TileWorkerMatrixTests(unittest.TestCase):
    def test_surface_rejects_active_default_sqlite_before_draw(self):
        mesh, faces = make_fixture(1, .7)
        with real_default_learning_store() as learner:
            self.assertIsNotNone(configured_learner())
            before_schema = sqlite_schema(learner)
            with self.assertRaisesRegex(ValueError,
                                        "SURFACE_PLAN_REQUIRES_FIXED_POLICY_WITHOUT_LEARNING"):
                surface.measure_scene("default-learning", mesh, faces, 32, 1, 1)
            self.assertEqual(learner.samples(), [])
            self.assertEqual(learner.status(), [])
            self.assertEqual(sqlite_schema(learner), before_schema)

    def test_surface_does_not_create_explicit_missing_learning_database(self):
        mesh, faces = make_fixture(1, .7)
        with real_default_learning_store() as learner:
            missing = learner.path.parent / "missing.sqlite3"
            self.assertFalse(missing.exists())
            os.environ["ARE_LEARNING_DB"] = str(missing)
            with self.assertRaisesRegex(ValueError,
                                        "SURFACE_PLAN_REQUIRES_FIXED_POLICY_WITHOUT_LEARNING"):
                surface.measure_scene("missing-learning", mesh, faces, 32, 1, 1)
            self.assertFalse(missing.exists())

    def test_matrix_rejects_active_default_sqlite_before_draw(self):
        from software_gpu.benchmarks.benchmark_tile_workers import run_matrix
        with real_default_learning_store() as learner:
            self.assertIsNotNone(configured_learner())
            before_schema = sqlite_schema(learner)
            with self.assertRaisesRegex(ValueError,
                                        "SURFACE_PLAN_REQUIRES_FIXED_POLICY_WITHOUT_LEARNING"):
                run_matrix(pixels=32, workers=(1,), tile_sizes=(16,),
                           repeats=1, scenes=("clustered",))
            self.assertEqual(learner.samples(), [])
            self.assertEqual(learner.status(), [])
            self.assertEqual(sqlite_schema(learner), before_schema)

    def test_explicit_off_allows_real_draws_without_mutating_default_sqlite(self):
        from software_gpu.benchmarks.benchmark_tile_workers import run_matrix
        with real_default_learning_store("off") as learner:
            self.assertIsNone(configured_learner())
            before_schema = sqlite_schema(learner)
            report = run_matrix(pixels=32, workers=(1,), tile_sizes=(16,),
                                repeats=1, scenes=("clustered",))
            self.assertFalse(report["learning_enabled"])
            self.assertFalse(report["results"][0]["learning_enabled"])
            self.assertTrue(report["cross_configuration_rgba_depth_parity"])
            self.assertIn("software_gpu/learning.py", report["source_paths_sha256"])
            self.assertEqual(learner.samples(), [])
            self.assertEqual(learner.status(), [])
            self.assertEqual(sqlite_schema(learner), before_schema)

    def test_matrix_still_rejects_explicit_learning_database(self):
        from software_gpu.benchmarks.benchmark_tile_workers import run_matrix
        with real_default_learning_store() as learner:
            os.environ["ARE_LEARNING_DB"] = str(learner.path)
            with self.assertRaisesRegex(ValueError,
                                        "TILE_MATRIX_REQUIRES_FIXED_POLICY_WITHOUT_LEARNING_DB"):
                run_matrix(pixels=32, workers=(1,), tile_sizes=(16,),
                           repeats=1, scenes=("clustered",))
            self.assertEqual(learner.samples(), [])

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
