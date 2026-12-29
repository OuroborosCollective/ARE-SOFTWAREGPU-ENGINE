"""Regression contracts for the affine layered Numba fast path.

The affine reference path is always tested. Numba-specific tests activate when
Numba and ``_analyze_affine_ring_layers_numba`` are available in WorldForge.
The optional backend must return the same result contract as the reference:
``ring_detected``, ``mirror_symmetric``, ``layer_count`` and
``layer_ring_flags``. When reconstruction is requested it must also return a
finite ``reconstructed`` array with the input shape.
"""
from dataclasses import dataclass
import unittest

import numpy as np

from software_gpu.integrations.worldforge import _analyze_affine_ring_layers

try:
    import numba  # noqa: F401
except ImportError:
    NUMBA_AVAILABLE = False
else:
    NUMBA_AVAILABLE = True

try:
    from software_gpu.integrations.worldforge import (
        _analyze_affine_ring_layers_numba,
    )
except ImportError:
    _analyze_affine_ring_layers_numba = None

NUMBA_FAST_PATH_AVAILABLE = (
    NUMBA_AVAILABLE and _analyze_affine_ring_layers_numba is not None)


@dataclass(frozen=True)
class RingFixture:
    points: np.ndarray
    transformed: np.ndarray


def make_affine_layers(
    layer_values=(-1.0, 0.0, 1.0), segments=16, dtype=np.float32
):
    """Build symmetric affine elliptical rings and a non-symmetric variant."""
    angles = np.arange(segments, dtype=np.float64) * (2 * np.pi / segments)
    affine = np.asarray([[2.0, 0.45], [-0.2, 1.25]], dtype=np.float64)
    layers = []
    for layer in layer_values:
        xy = np.stack([np.cos(angles), np.sin(angles)], axis=1)
        xy = xy @ affine.T
        layers.append(np.column_stack([xy, np.full(segments, layer)]))
    points = np.concatenate(layers).astype(dtype)

    non_symmetric = points.copy()
    non_symmetric[:segments, 2] -= 0.35
    return RingFixture(points=points, transformed=non_symmetric)


def assert_result_contract(testcase, result, point_shape):
    testcase.assertIsInstance(result, dict)
    testcase.assertIn("ring_detected", result)
    testcase.assertIn("mirror_symmetric", result)
    testcase.assertIn("layer_count", result)
    testcase.assertIn("layer_ring_flags", result)
    testcase.assertIsInstance(result["ring_detected"], (bool, np.bool_))
    testcase.assertIsInstance(result["mirror_symmetric"], (bool, np.bool_))
    testcase.assertGreaterEqual(result["layer_count"], 0)
    testcase.assertEqual(len(result["layer_ring_flags"]), result["layer_count"])
    if result.get("reconstructed") is not None:
        testcase.assertEqual(result["reconstructed"].shape, point_shape)
        testcase.assertTrue(np.isfinite(result["reconstructed"]).all())


class AffineMirrorReferenceTests(unittest.TestCase):
    def test_symmetric_layers_are_detected_and_mirror_validated(self):
        fixture = make_affine_layers()
        result = _analyze_affine_ring_layers(fixture.points)
        assert_result_contract(self, result, fixture.points.shape)
        self.assertTrue(result["ring_detected"])
        self.assertTrue(result["mirror_symmetric"])
        self.assertEqual(result["layer_count"], 3)
        self.assertEqual(result["layer_ring_flags"], (True, True, True))

    def test_asymmetric_layer_positions_fail_mirror_validation(self):
        fixture = make_affine_layers(layer_values=(-1.0, 0.25, 1.0))
        result = _analyze_affine_ring_layers(fixture.points)
        self.assertTrue(result["ring_detected"])
        self.assertFalse(result["mirror_symmetric"])

    def test_affine_translation_and_rotation_preserve_detection(self):
        fixture = make_affine_layers()
        rotation = np.asarray([[0.6, -0.8, 0.0], [0.8, 0.6, 0.0], [0.0, 0.0, 1.0]])
        transformed = fixture.points @ rotation.T + np.asarray([11.0, -7.0, 3.0])
        result = _analyze_affine_ring_layers(transformed)
        self.assertTrue(result["ring_detected"])
        self.assertTrue(result["mirror_symmetric"])

    def test_degenerate_and_nonfinite_inputs_fail_closed(self):
        line = np.column_stack([
            np.linspace(-1.0, 1.0, 24),
            np.zeros(24),
            np.zeros(24),
        ]).astype(np.float32)
        nonfinite = np.zeros((24, 3), dtype=np.float32)
        nonfinite[0, 0] = np.nan
        for points in (line, nonfinite, np.zeros((5, 3), dtype=np.float32)):
            result = _analyze_affine_ring_layers(points)
            self.assertFalse(result["ring_detected"])
            self.assertFalse(result["mirror_symmetric"])
            self.assertIsNone(result["reconstructed"])

    def test_reconstruction_is_finite_and_shape_preserving(self):
        fixture = make_affine_layers()
        result = _analyze_affine_ring_layers(fixture.points)
        reconstructed = result["reconstructed"]
        self.assertEqual(reconstructed.shape, fixture.points.shape)
        self.assertEqual(reconstructed.dtype, fixture.points.dtype)
        self.assertTrue(np.isfinite(reconstructed).all())


@unittest.skipUnless(
    NUMBA_FAST_PATH_AVAILABLE,
    "Numba fast path is optional and is not installed in this environment",
)
class NumbaAffineFastPathTests(unittest.TestCase):
    def _run(self, points, **kwargs):
        return _analyze_affine_ring_layers_numba(points, **kwargs)

    def test_warm_and_cold_results_match_reference(self):
        fixture = make_affine_layers()
        reference = _analyze_affine_ring_layers(fixture.points)
        cold = self._run(fixture.points, reconstruct=True)
        warm = self._run(fixture.points, reconstruct=True)
        assert_result_contract(self, cold, fixture.points.shape)
        assert_result_contract(self, warm, fixture.points.shape)
        for result in (cold, warm):
            self.assertEqual(result["ring_detected"], reference["ring_detected"])
            self.assertEqual(result["mirror_symmetric"], reference["mirror_symmetric"])
            self.assertEqual(result["layer_count"], reference["layer_count"])
            self.assertEqual(tuple(result["layer_ring_flags"]), reference["layer_ring_flags"])

    def test_asymmetric_layers_match_reference(self):
        fixture = make_affine_layers(layer_values=(-1.0, 0.25, 1.0))
        reference = _analyze_affine_ring_layers(fixture.points)
        result = self._run(fixture.points, reconstruct=False)
        self.assertEqual(result["ring_detected"], reference["ring_detected"])
        self.assertEqual(result["mirror_symmetric"], reference["mirror_symmetric"])
        self.assertEqual(result["layer_ring_flags"], reference["layer_ring_flags"])

    def test_degenerate_inputs_match_reference_without_crashing(self):
        points = np.zeros((24, 3), dtype=np.float32)
        reference = _analyze_affine_ring_layers(points)
        result = self._run(points, reconstruct=True)
        self.assertEqual(result["ring_detected"], reference["ring_detected"])
        self.assertEqual(result["mirror_symmetric"], reference["mirror_symmetric"])
        self.assertIsNone(result.get("reconstructed"))

    def test_thread_count_does_not_change_results(self):
        fixture = make_affine_layers(segments=32)
        reference = _analyze_affine_ring_layers(fixture.points)
        results = []
        for threads in (1, 2, 4):
            numba.set_num_threads(threads)
            results.append(self._run(fixture.points, reconstruct=True))
        for result in results:
            self.assertEqual(result["ring_detected"], reference["ring_detected"])
            self.assertEqual(result["mirror_symmetric"], reference["mirror_symmetric"])
            self.assertEqual(tuple(result["layer_ring_flags"]), reference["layer_ring_flags"])


if __name__ == "__main__":
    unittest.main()
