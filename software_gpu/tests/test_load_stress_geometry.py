"""Analytic generated-sphere and real CPU benchmark regressions.

Generated inputs test geometry and measurement contracts, never production
asset provenance or a GPU performance claim. Timings are not pass thresholds.
"""
import hashlib
import math
import os
from pathlib import Path
import statistics
import sys
import tempfile
import unittest
from unittest.mock import patch

import numpy as np

from software_gpu.benchmarks import load_stress_benchmark as benchmark
from software_gpu.benchmarks.compare_tile_backends import FlatShader, make_fixture
from software_gpu.core.device import VirtualGPU
from software_gpu.learning import LocalLearner, default_db


class StressSphereGeometryTests(unittest.TestCase):
    def test_sphere_has_unit_radius_and_three_independent_axes(self):
        vertices, faces = benchmark.generate_stress_mesh(8, 12)
        points = np.asarray([v.position[:3] for v in vertices], dtype=np.float64)
        np.testing.assert_allclose(np.linalg.norm(points, axis=1), 1.0, atol=1e-7)
        self.assertEqual(np.linalg.matrix_rank(points), 3)
        self.assertEqual(len(faces), 2 * 8 * 12)
        # Equatorial quarter turns have independent x/z coordinates.
        np.testing.assert_allclose(points[4 * 13], [0, 0, 1], atol=1e-7)
        np.testing.assert_allclose(points[4 * 13 + 3], [1, 0, 0], atol=1e-7)

    def test_faces_between_polar_bands_are_nondegenerate(self):
        rings, sectors = 9, 14
        vertices, faces = benchmark.generate_stress_mesh(rings, sectors)
        points = np.asarray([v.position[:3] for v in vertices], dtype=np.float64)
        interior = np.asarray(faces[2 * sectors: -2 * sectors])
        a, b, c = (points[interior[:, col]] for col in range(3))
        area = np.linalg.norm(np.cross(b - a, c - a), axis=1)
        self.assertTrue(np.all(area > 1e-8))
        normals = np.asarray([v.normal for v in vertices])
        np.testing.assert_allclose(normals, points, atol=0)
        self.assertTrue(np.all(interior >= 0))
        self.assertTrue(np.all(interior < len(vertices)))

    def test_generated_geometry_repeats_byte_for_byte(self):
        first, first_faces = benchmark.generate_stress_mesh(7, 11)
        second, second_faces = benchmark.generate_stress_mesh(7, 11)
        self.assertEqual(first_faces, second_faces)
        for field in ("position", "normal", "color"):
            a = np.asarray([getattr(v, field) for v in first])
            b = np.asarray([getattr(v, field) for v in second])
            self.assertEqual(a.tobytes(), b.tobytes())

    def test_poles_and_longitude_seam_are_exactly_closed(self):
        rings, sectors = 8, 12
        vertices, _ = benchmark.generate_stress_mesh(rings, sectors)
        points = np.asarray([v.position[:3] for v in vertices]).reshape(rings + 1, sectors + 1, 3)
        self.assertEqual(points[:, 0].tobytes(), points[:, -1].tobytes())
        for row in (0, -1):
            np.testing.assert_array_equal(points[row], np.tile(points[row, 0], (sectors + 1, 1)))

    def test_invalid_mesh_dimensions_are_rejected(self):
        for rings, sectors in ((0, 8), (1, 8), (-1, 8), (4, 0), (4, 2),
                               (True, 8), (4, False), (2.5, 8), (4, 6.5)):
            with self.subTest(rings=rings, sectors=sectors):
                with self.assertRaisesRegex(ValueError, "STRESS_MESH_DIMENSIONS"):
                    benchmark.generate_stress_mesh(rings, sectors)

    def test_unbounded_mesh_dimensions_are_rejected(self):
        for rings, sectors in ((10**12, 8), (4, 10**12), (512, 512)):
            with self.subTest(rings=rings, sectors=sectors):
                with self.assertRaisesRegex(ValueError, "STRESS_MESH_DIMENSIONS"):
                    benchmark.generate_stress_mesh(rings, sectors)


class RealStressMeasurementTests(unittest.TestCase):
    def test_seeded_gemm_has_raw_times_output_hash_and_no_frame_claim(self):
        device = VirtualGPU.get_current_device()
        allocated_before = device.memory.allocated_bytes
        first = benchmark.measure_compute_stage(device, 8, repeats=15, seed=991)
        second = benchmark.measure_compute_stage(device, 8, repeats=15, seed=991)
        self.assertEqual(device.memory.allocated_bytes, allocated_before)
        self.assertEqual(first["scope"], "cpu_gemm_kernel_only")
        self.assertEqual(first["input_sha256"], second["input_sha256"])
        self.assertEqual(first["output_sha256"], second["output_sha256"])
        self.assertEqual(first["statistics_ms"]["n"], 15)
        self.assertEqual(len(first["samples_ms"]), 15)
        self.assertEqual(first["statistics_ms"]["median"], statistics.median(first["samples_ms"]))
        self.assertTrue(all(math.isfinite(x) and x > 0 for x in first["samples_ms"]))
        self.assertNotIn("fps", first)
        self.assertNotIn("final_score", first)
        self.assertTrue(first["replay_byte_identical"])
        # The seed defines actual input values without changing global RNG state.
        rng = np.random.default_rng(991)
        a, b = [rng.standard_normal((8, 8)).astype(np.float32) for _ in range(2)]
        self.assertEqual(first["input_sha256"], hashlib.sha256(a.tobytes() + b.tobytes()).hexdigest())

    def test_full_draw_retains_actual_color_and_float32_depth_replay(self):
        with patch.dict(os.environ, {"ARE_LEARNING_DB": "off"}):
            row = benchmark.measure_graphics_stage(4, 6, pixels=(24, 24), workers=1, repeats=15)
        self.assertEqual(row["scope"], "cpu_framebuffer_clear_and_complete_draw")
        self.assertEqual(row["triangles"], 48)
        self.assertEqual(len(row["samples_ms"]), 15)
        self.assertEqual(row["statistics_ms"]["median"], statistics.median(row["samples_ms"]))
        self.assertEqual(len(row["rgba8_sha256"]), 64)
        self.assertEqual(len(row["depth_float32_sha256"]), 64)
        self.assertGreater(row["written_pixels"], 0)
        self.assertTrue(row["replay_byte_identical"])
        self.assertFalse(row["asset_import_measured"])
        self.assertFalse(row["presentation_measured"])
        self.assertFalse(row["learning_enabled"])

    def test_measurement_rejects_insufficient_repeats_before_work(self):
        device = VirtualGPU.get_current_device()
        before = device.memory.allocated_bytes
        for repeats in (0, 14, True, 15.0, 1001):
            with self.subTest(repeats=repeats):
                with self.assertRaisesRegex(ValueError, "STRESS_REPEATS"):
                    benchmark.measure_compute_stage(device, 8, repeats=repeats, seed=991)
                with self.assertRaisesRegex(ValueError, "STRESS_REPEATS"):
                    benchmark.measure_graphics_stage(4, 6, pixels=(24, 24), workers=1, repeats=repeats)
        self.assertEqual(device.memory.allocated_bytes, before)


class RealStressLearningIsolationTests(unittest.TestCase):
    """Real SQLite stores and renderers; environment changes configure the tests."""

    def setUp(self):
        temporary = tempfile.TemporaryDirectory(prefix="are-stress-learning-")
        self.addCleanup(temporary.cleanup)
        self.root = Path(temporary.name)
        settings = patch.dict(os.environ, {
            "XDG_STATE_HOME": str(self.root / "state"),
            "ARE_LEARNING_DB": "off", "ARE_REFINEMENT_MODE": "learn",
        })
        settings.start()
        self.addCleanup(settings.stop)

    def _seed_actual_store(self, path):
        learner = LocalLearner(path)
        renderer = benchmark.SoftwareRasterizer(benchmark.Framebuffer(24, 24), num_threads=1)
        try:
            self.assertIsNotNone(renderer.local_learner)
            self.assertEqual(renderer.local_learner.path, path.resolve())
            vertices, faces = make_fixture(1, .4)
            renderer.draw_mesh(vertices, faces, FlatShader())
        finally:
            renderer.executor.shutdown(wait=True)
        self.assertGreater(len(learner.samples()), 0)
        return learner

    def _assert_learning_rejected(self, learner, *, renderer_expected):
        samples, profiles = learner.samples(), learner.status()
        device = VirtualGPU.get_current_device()
        draws_before = device.total_draw_calls
        renderers, error = [], None
        init_code = benchmark.SoftwareRasterizer.__init__.__code__
        previous_profile = sys.getprofile()

        def capture_actual_renderer(frame, event, result):
            # Observe the real constructor without replacing any renderer or DB.
            if event == "return" and frame.f_code is init_code:
                renderers.append(frame.f_locals["self"])

        sys.setprofile(capture_actual_renderer)
        try:
            try:
                benchmark.measure_graphics_stage(4, 6, pixels=(24, 24), workers=1)
            except ValueError as exc:
                error = exc
        finally:
            sys.setprofile(previous_profile)
        with self.subTest(gate="reject_active_learning"):
            self.assertEqual(str(error), "STRESS_REQUIRES_FIXED_POLICY_WITHOUT_LEARNING_DB")
        with self.subTest(gate="no_draw_before_rejection"):
            self.assertEqual(device.total_draw_calls, draws_before)
        with self.subTest(gate="learning_rows_unchanged"):
            self.assertEqual(len(learner.samples()), len(samples))
            self.assertEqual(learner.samples(), samples)
            self.assertEqual(learner.status(), profiles)
        self.assertEqual(len(renderers), int(renderer_expected))
        for renderer in renderers:
            try:
                with self.assertRaisesRegex(RuntimeError, "shutdown"):
                    renderer.executor.submit(lambda: None)
            finally:
                renderer.executor.shutdown(wait=True)

    def test_existing_default_database_is_rejected_without_learning_or_draw(self):
        os.environ.pop("ARE_LEARNING_DB", None)
        learner = self._seed_actual_store(default_db())
        self._assert_learning_rejected(learner, renderer_expected=True)

    def test_explicit_database_is_rejected_without_learning_or_draw(self):
        path = self.root / "explicit.sqlite3"
        os.environ["ARE_LEARNING_DB"] = str(path)
        learner = self._seed_actual_store(path)
        self._assert_learning_rejected(learner, renderer_expected=False)

    def test_explicit_missing_database_is_not_created(self):
        path = self.root / "missing.sqlite3"
        os.environ["ARE_LEARNING_DB"] = str(path)
        with self.assertRaisesRegex(ValueError, "STRESS_REQUIRES_FIXED_POLICY_WITHOUT_LEARNING_DB"):
            benchmark.measure_graphics_stage(4, 6, pixels=(24, 24), workers=1)
        self.assertFalse(path.exists())

    def test_off_allows_real_draws_without_changing_existing_default_database(self):
        os.environ.pop("ARE_LEARNING_DB", None)
        learner = self._seed_actual_store(default_db())
        samples, profiles = learner.samples(), learner.status()
        os.environ["ARE_LEARNING_DB"] = "off"
        row = benchmark.measure_graphics_stage(4, 6, pixels=(24, 24), workers=1)
        self.assertFalse(row["learning_enabled"])
        self.assertTrue(row["replay_byte_identical"])
        self.assertEqual(len(row["samples_ms"]), 15)
        self.assertGreater(row["written_pixels"], 0)
        self.assertEqual(learner.samples(), samples)
        self.assertEqual(learner.status(), profiles)


if __name__ == "__main__":
    unittest.main()
