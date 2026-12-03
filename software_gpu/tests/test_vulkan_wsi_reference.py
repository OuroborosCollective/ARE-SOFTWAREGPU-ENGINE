"""Issue 323: exact frame reference and validation-layer activation proof.

Runs without a Vulkan loader. The loader log is the committed real Khronos
loader 1.3.275 output of the Issue 323 validation run, not a synthetic string.
"""
import hashlib
from pathlib import Path
import struct
import unittest

from software_gpu.drivers import wsi_reference as ref

ROOT = Path(__file__).resolve().parents[2]
REAL_LOG = ROOT / "evidence/issue323-vulkan-wsi/final/validation.stdout"


class TestExactReference(unittest.TestCase):
    def test_rgba_digest_is_derived_by_the_exact_reference(self):
        rgba, depth, covered = ref.exact_reference_frame()
        self.assertEqual(covered, 66)
        self.assertEqual(hashlib.sha256(rgba).hexdigest(), ref.REFERENCE_RGBA_SHA256)
        self.assertEqual(set(struct.unpack("<256f", depth)), {0.5, 1.0})

    def test_top_left_rule_excludes_the_hypotenuse_samples(self):
        rgba, _, _ = ref.exact_reference_frame()
        pixel = lambda x, y: rgba[(y * 16 + x) * 4:(y * 16 + x) * 4 + 4]
        self.assertEqual(pixel(2, 2), bytes(ref.RED))     # first interior sample
        self.assertEqual(pixel(2, 12), bytes(ref.RED))    # x + y + 1 == 15: inside
        self.assertEqual(pixel(2, 13), bytes(4))          # centre exactly on x + y == 16
        self.assertEqual(pixel(1, 2), bytes(4))
        self.assertEqual(pixel(2, 1), bytes(4))

    def test_native_frame_comparison_accepts_one_ulp_and_rejects_more(self):
        rgba, depth, _ = ref.exact_reference_frame()
        self.assertEqual(ref.compare_native_frame(rgba, depth)["depth_max_abs_error"], 0.0)
        values = list(struct.unpack("<256f", depth))
        covered = values.index(0.5)
        values[covered] = 0.5 - ref.DEPTH_TOLERANCE
        report = ref.compare_native_frame(rgba, struct.pack("<256f", *values))
        self.assertEqual(report["depth_samples_not_bit_exact"], 1)
        self.assertEqual(report["depth_max_abs_error"], ref.DEPTH_TOLERANCE)
        values[covered] = 0.5 - 4 * ref.DEPTH_TOLERANCE
        with self.assertRaisesRegex(RuntimeError, "DEPTH_MISMATCH"):
            ref.compare_native_frame(rgba, struct.pack("<256f", *values))
        values[covered] = float("nan")
        with self.assertRaisesRegex(RuntimeError, "DEPTH_MISMATCH"):
            ref.compare_native_frame(rgba, struct.pack("<256f", *values))
        values[covered] = 0.5
        values[0] = 0.999
        with self.assertRaisesRegex(RuntimeError, "DEPTH_CLEAR_MISMATCH"):
            ref.compare_native_frame(rgba, struct.pack("<256f", *values))
        flipped = bytearray(rgba)
        flipped[0] ^= 1
        with self.assertRaisesRegex(RuntimeError, "RGBA_MISMATCH"):
            ref.compare_native_frame(bytes(flipped), depth)
        with self.assertRaisesRegex(RuntimeError, "DEPTH_SIZE"):
            ref.compare_native_frame(rgba, depth[:-4])


class TestValidationLayerActivation(unittest.TestCase):
    def setUp(self):
        self.log = REAL_LOG.read_bytes()

    def test_real_loader_log_proves_instance_and_device_insertion(self):
        self.assertEqual(ref.validation_layer_activation(self.log), {
            "instance_layer_inserted": True, "device_layer_inserted": True,
            "instance_callstack": True, "device_callstack": True})

    def test_discovery_text_alone_is_not_activation(self):
        discovery = b"\n".join(
            line for line in self.log.split(b"\n")
            if b"Insert" not in line and b"callstack" not in line)
        # The old gate accepted exactly this: the name appears, the layer does not run.
        self.assertIn(b"VK_LAYER_KHRONOS_validation", discovery)
        with self.assertRaisesRegex(RuntimeError, "NOT_ACTIVE:device_callstack,"
                                    "device_layer_inserted,instance_callstack,"
                                    "instance_layer_inserted"):
            ref.validation_layer_activation(discovery)

    def test_each_missing_proof_is_named(self):
        for needle, missing in ((b"Insert instance layer", "instance_layer_inserted"),
                                (b"Inserted device layer", "device_layer_inserted")):
            cut = b"\n".join(line for line in self.log.split(b"\n") if needle not in line)
            with self.assertRaisesRegex(RuntimeError, "NOT_ACTIVE:" + missing + "$"):
                ref.validation_layer_activation(cut)

    def test_another_layer_in_the_chain_does_not_count(self):
        other = self.log.replace(b"VK_LAYER_KHRONOS_validation", b"VK_LAYER_MESA_device_select")
        with self.assertRaisesRegex(RuntimeError, "NOT_ACTIVE"):
            ref.validation_layer_activation(other)


if __name__ == "__main__":
    unittest.main()
