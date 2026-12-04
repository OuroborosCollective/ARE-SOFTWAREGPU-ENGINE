"""Analytic generated-sphere and real CPU benchmark regressions.

Generated inputs test geometry and measurement contracts, never production
asset provenance or a GPU performance claim. Timings are not pass thresholds.
"""
import hashlib
import math
import statistics
import unittest

import numpy as np

from software_gpu.benchmarks import load_stress_benchmark as benchmark
from software_gpu.core.device import VirtualGPU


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


if __name__ == "__main__":
    unittest.main()
