"""Execute the real C++ raster behind the optional GeckoView JNI prototype.

The integer pixel oracle is independent of the engine's floating edge functions.
Host execution proves this CPU path only, not Android/JNI/browser execution.
"""
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import unittest


ROOT = Path(__file__).resolve().parents[2]
NATIVE = ROOT / "android/geckoview-prototype/src/main/cpp"
FLAGS = ("-std=c++17", "-O3", "-fno-fast-math", "-ffp-contract=off", "-Wall", "-Wextra", "-Werror")


class TestGeckoViewNative(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.compiler = shutil.which("g++") or shutil.which("clang++") or shutil.which("c++")
        if cls.compiler is None:
            raise RuntimeError("NATIVE_CPP_COMPILER_REQUIRED")
        cls.temporary = tempfile.TemporaryDirectory(prefix="are-geckoview-native-")
        cls.addClassCleanup(cls.temporary.cleanup)
        cls.binary = Path(cls.temporary.name) / ("native-driver.exe" if sys.platform == "win32" else "native-driver")
        built = subprocess.run(
            [cls.compiler, *FLAGS, "-I", str(ROOT), str(NATIVE / "native_test_driver.cpp"), "-o", str(cls.binary)],
            capture_output=True, text=True, timeout=120,
        )
        if built.returncode != 0:
            raise RuntimeError("NATIVE_CPP_BUILD_FAILED:" + built.stderr[-6000:])

    def run_driver(self, mode):
        result = subprocess.run([str(self.binary), mode], capture_output=True, timeout=20)
        self.assertEqual(result.returncode, 0, result.stderr.decode("utf-8", errors="replace"))
        return result

    def verify_frame(self, result):
        self.assertEqual(len(result.stdout), 64 * 64 * 8)
        rgba = result.stdout[:64 * 64 * 4]
        depth = struct.unpack("=4096f", result.stdout[64 * 64 * 4:])
        expected = bytes(
            channel
            for y in range(64)
            for x in range(64)
            for channel in ((255, 0, 0, 255) if x + y < 63 else (0, 0, 0, 255))
        )
        self.assertEqual(rgba, expected)
        self.assertEqual(depth, tuple(0.0 if x + y < 63 else 1.0 for y in range(64) for x in range(64)))
        self.assertEqual(sum(rgba[i] == 255 for i in range(0, len(rgba), 4)), 2016)
        self.assertEqual(json.loads(result.stderr), {"status": 0, "counts": [4096, 2016, 2016]})
        self.assertEqual(hashlib.sha256(rgba).hexdigest(), "4b0b968560730b1a283a0f00946021da727ec963a7311ca120422424a841e91a")

    def test_real_cpu_frame_matches_all_4096_pixels_and_depth(self):
        self.verify_frame(self.run_driver("render"))

    def test_repeated_draws_reset_frame_depth_and_counters(self):
        first = self.run_driver("render")
        replay = self.run_driver("replay")
        self.verify_frame(replay)
        self.assertEqual(replay.stdout, first.stdout)
        self.assertEqual(replay.stderr, first.stderr)

    def test_actual_rounding_and_flush_modes_fail_without_mutation(self):
        for mode in ("round-down", "round-up", "round-zero", "flush-to-zero"):
            with self.subTest(mode=mode):
                result = self.run_driver(mode)
                self.assertEqual(json.loads(result.stdout), {
                    "rejected": True, "unchanged": True, "nativeStatus": 3, "recovered": True,
                })
                self.assertEqual(result.stderr, b"")

    def test_fast_math_is_rejected_by_the_actual_core(self):
        # Override the safe flag intentionally in this negative compiler test.
        built = subprocess.run(
            [self.compiler, *FLAGS, "-ffast-math", "-I", str(ROOT),
             str(NATIVE / "native_test_driver.cpp"), "-c", "-o", str(Path(self.temporary.name) / "rejected.o")],
            capture_output=True, text=True, timeout=120,
        )
        self.assertNotEqual(built.returncode, 0)
        self.assertIn("Fast math violates ordered-f32-v1", built.stderr)


if __name__ == "__main__":
    unittest.main()
