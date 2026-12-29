"""Regression contracts for bounded WorldForge tile rendering."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np

from software_gpu.integrations.worldforge import (
    _analyze_affine_ring_layers,
    _batch_tile_meshes,
    _is_concentric_ring_cloud,
    _remap_tile_faces,
    draw,
    draw_tiles,
    iter_geometry_tiles,
)


class WorldForgeDrawTilesTests(unittest.TestCase):
    def setUp(self):
        self.points = np.asarray([
            [0., 0., 0.], [1., 0., 0.], [0., 1., 0.],
            [1., 1., 0.], [2., 0., 0.], [2., 1., 0.],
        ], dtype=np.float32)
        self.faces = np.asarray([
            [0, 1, 2], [1, 3, 2], [1, 4, 3], [4, 5, 3],
        ], dtype=np.int32)

    def test_batch_offsets_faces_and_preserves_order(self):
        tiles = [
            {"points": self.points[:3], "faces": np.asarray([[0, 1, 2]], dtype=np.int32)},
            {"points": self.points[3:], "faces": np.asarray([[0, 1, 2]], dtype=np.int32)},
        ]
        batches = list(_batch_tile_meshes(tiles, max_triangles=8, max_vertices=8))
        self.assertEqual(len(batches), 1)
        points, faces = batches[0]
        self.assertEqual(points.shape, (6, 3))
        self.assertEqual(faces.tolist(), [[0, 1, 2], [3, 4, 5]])

    def test_hybrid_remap_selects_searchsorted_for_sparse_small_tile(self):
        global_faces = np.asarray([[10, 200, 900], [10, 900, 1200]], dtype=np.int32)
        vertex_ids = np.unique(global_faces.reshape(-1))
        strategy, local_faces = _remap_tile_faces(global_faces, vertex_ids, 10000)
        self.assertEqual(strategy, "searchsorted")
        self.assertEqual(local_faces.tolist(), [[0, 1, 2], [0, 2, 3]])

    def test_hybrid_remap_selects_dense_for_large_dense_tile(self):
        global_faces = np.arange(8192 * 3, dtype=np.int32).reshape(-1, 3)
        vertex_ids = np.arange(8192, dtype=np.int32)
        global_faces %= len(vertex_ids)
        strategy, local_faces = _remap_tile_faces(global_faces, vertex_ids, 100000)
        self.assertEqual(strategy, "dense")
        self.assertTrue(np.array_equal(local_faces, global_faces))

    def test_concentric_ring_fast_path_selects_searchsorted_with_parity(self):
        angles = np.arange(8, dtype=np.float32) * (2 * np.pi / 8)
        ring_points = np.vstack([
            np.stack([np.cos(angles), np.sin(angles), np.zeros(8)], axis=1),
            np.stack([2 * np.cos(angles), 2 * np.sin(angles), np.zeros(8)], axis=1),
        ]).astype(np.float32)
        global_faces = np.asarray([
            [i, (i + 1) % 8, 8 + i]
            for i in range(8)
        ], dtype=np.int32)
        vertex_ids = np.unique(global_faces.reshape(-1))
        self.assertTrue(_is_concentric_ring_cloud(ring_points))
        strategy, local_faces = _remap_tile_faces(
            global_faces, vertex_ids, 100000, ring_hint=True)
        expected = np.searchsorted(vertex_ids, global_faces).astype(np.int32)
        self.assertEqual(strategy, "searchsorted")
        self.assertTrue(np.array_equal(local_faces, expected))

    def test_non_ring_points_do_not_trigger_ring_fast_path(self):
        points = np.asarray([
            [0., 0., 0.], [1., 0., 0.], [0., 2., 0.],
            [3., 1., 0.], [2., 4., 0.], [5., 2., 0.],
        ], dtype=np.float32)
        self.assertFalse(_is_concentric_ring_cloud(points))

    def test_affine_elliptical_rings_trigger_ring_fast_path(self):
        angles = np.arange(12, dtype=np.float64) * (2 * np.pi / 12)
        base = np.vstack([
            np.stack([np.cos(angles), np.sin(angles), np.zeros(12)], axis=1),
            np.stack([2 * np.cos(angles), 2 * np.sin(angles), np.zeros(12)], axis=1),
        ])
        affine = np.asarray([[2.5, 0.7], [-0.35, 1.4]])
        transformed_xy = base[:, :2] @ affine.T + np.asarray([4., -3.])
        points = np.column_stack([transformed_xy, base[:, 2]]).astype(np.float32)
        self.assertTrue(_is_concentric_ring_cloud(points))

    def test_affine_ring_fast_path_preserves_remap_parity(self):
        angles = np.arange(12, dtype=np.float32) * (2 * np.pi / 12)
        points = np.vstack([
            np.stack([2.5 * np.cos(angles), 0.8 * np.sin(angles), np.zeros(12)], axis=1),
            np.stack([5. * np.cos(angles), 1.6 * np.sin(angles), np.zeros(12)], axis=1),
        ]).astype(np.float32)
        faces = np.asarray([
            [i, (i + 1) % 12, 12 + i]
            for i in range(12)
        ], dtype=np.int32)
        ids = np.unique(faces.reshape(-1))
        self.assertTrue(_is_concentric_ring_cloud(points))
        _, affine_faces = _remap_tile_faces(
            faces, ids, 100000, ring_hint=True)
        _, reference_faces = _remap_tile_faces(
            faces, ids, 100000, ring_hint=False)
        self.assertTrue(np.array_equal(affine_faces, reference_faces))

    def test_affine_layered_rings_are_mirror_checked_and_reconstructed(self):
        angles = np.arange(8, dtype=np.float64) * (2 * np.pi / 8)
        layers = []
        affine = np.asarray([[2.0, 0.45], [-0.2, 1.25]])
        for z in (-1., 0., 1.):
            xy = np.stack([np.cos(angles), np.sin(angles)], axis=1)
            xy = xy @ affine.T
            layers.append(np.column_stack([xy, np.full(8, z)]))
        points = np.concatenate(layers).astype(np.float32)

        analysis = _analyze_affine_ring_layers(points)

        self.assertTrue(analysis["ring_detected"])
        self.assertTrue(analysis["mirror_symmetric"])
        self.assertEqual(analysis["layer_count"], 3)
        self.assertEqual(analysis["layer_ring_flags"], (True, True, True))
        self.assertEqual(analysis["reconstructed"].shape, points.shape)
        self.assertTrue(np.isfinite(analysis["reconstructed"]).all())

    def test_geometry_tiles_mark_concentric_ring_fast_path(self):
        angles = np.arange(8, dtype=np.float32) * (2 * np.pi / 8)
        points = np.vstack([
            np.stack([np.cos(angles), np.sin(angles), np.zeros(8)], axis=1),
            np.stack([2 * np.cos(angles), 2 * np.sin(angles), np.zeros(8)], axis=1),
        ]).astype(np.float32)
        faces = np.asarray([
            [i, (i + 1) % 8, 8 + i]
            for i in range(8)
        ], dtype=np.int32)
        tiles = list(iter_geometry_tiles(points, faces, cells=1))
        self.assertEqual(len(tiles), 1)
        self.assertTrue(tiles[0]["ring_fast_path"])

    def test_batch_flushes_on_triangle_or_vertex_budget(self):
        tiles = list(iter_geometry_tiles(self.points, self.faces, cells=2))
        self.assertGreater(len(tiles), 1)
        self.assertGreater(len(list(_batch_tile_meshes(tiles, max_triangles=2, max_vertices=64))), 1)
        self.assertGreater(len(list(_batch_tile_meshes(tiles, max_triangles=64, max_vertices=4))), 1)

    def test_single_oversize_tile_fails_closed(self):
        tile = {"points": self.points, "faces": self.faces}
        with self.assertRaisesRegex(ValueError, "GEOMETRY_TILE_BUDGET_EXCEEDED"):
            list(_batch_tile_meshes([tile], max_triangles=3, max_vertices=64))
        with self.assertRaisesRegex(ValueError, "GEOMETRY_TILE_BUDGET_EXCEEDED"):
            list(_batch_tile_meshes([tile], max_triangles=64, max_vertices=5))

    def test_empty_tiles_fail_closed_without_output(self):
        with TemporaryDirectory() as tmp:
            with self.assertRaisesRegex(ValueError, "GEOMETRY_TILES_EMPTY"):
                draw_tiles([], np.eye(3, dtype=np.float32), 32, Path(tmp) / "empty.bmp")
            self.assertFalse((Path(tmp) / "empty.bmp").exists())

    def test_tiled_frame_matches_full_mesh(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            basis = np.eye(3, dtype=np.float32)
            full_mask = draw(self.points, self.faces, basis, 64, root / "full.bmp")
            tiled_mask = draw_tiles(
                iter_geometry_tiles(self.points, self.faces, cells=2),
                basis, 64, root / "tiled.bmp")
            self.assertTrue(np.array_equal(full_mask, tiled_mask))
            self.assertEqual((root / "full.bmp").read_bytes(),
                             (root / "tiled.bmp").read_bytes())


    def test_draw_tiles_accepts_forced_batch_budgets(self):
        with TemporaryDirectory() as tmp:
            root = Path(tmp)
            basis = np.eye(3, dtype=np.float32)
            expected = draw(self.points, self.faces, basis, 64, root / "full.bmp")
            tiled = draw_tiles(
                iter_geometry_tiles(self.points, self.faces, cells=2),
                basis, 64, root / "batched.bmp",
                max_triangles=2, max_vertices=64)
            self.assertTrue(np.array_equal(expected, tiled))
            self.assertEqual((root / "full.bmp").read_bytes(),
                             (root / "batched.bmp").read_bytes())


if __name__ == "__main__":
    unittest.main()
