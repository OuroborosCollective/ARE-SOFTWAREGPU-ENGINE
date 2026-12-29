"""Regression contracts for bounded WorldForge tile rendering."""
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import numpy as np

from software_gpu.integrations.worldforge import (
    _batch_tile_meshes,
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
