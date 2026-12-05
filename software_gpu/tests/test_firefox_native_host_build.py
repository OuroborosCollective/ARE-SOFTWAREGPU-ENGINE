"""Focused companion-distribution tests using real installed license files.

Negative metadata copies test only license admission. A real compiled host and
native describe process validate the successful build, without a renderer mock.
"""
from importlib.metadata import PathDistribution, distribution
import importlib.util
import io
import json
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import unittest

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("are_native_host_builder_test", ROOT / "tools/build_firefox_native_host.py")
BUILDER = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(BUILDER)


class NativeHostBuildLicenseTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if sys.platform != "linux":
            raise unittest.SkipTest("The implemented companion build targets Linux.")
        cls.temporary = tempfile.TemporaryDirectory(prefix="are-native-build-licenses-")
        cls.root = Path(cls.temporary.name)
        cls.numpy = distribution("numpy")
        cls.bundled = sorted(path.name for path in Path(cls.numpy.locate_file("numpy.libs")).glob("*")
                             if path.is_file())
        cls.expected = BUILDER.collect_license_sources(ROOT, cls.numpy, cls.bundled)
        cls.metadata_dir = next(Path(str(path)).parts[0] for path in cls.numpy.files
                                if Path(str(path)).parts[0].endswith(".dist-info"))
        cls.primary_relative = next(name.removeprefix("licenses/numpy/") for name in cls.expected
                                    if cls.metadata_dir in name)

    @classmethod
    def tearDownClass(cls):
        cls.temporary.cleanup()

    def metadata_copy(self, name):
        """Independent copy of real distribution metadata for rejection cases."""
        site = self.root / name
        paths = {key.removeprefix("licenses/numpy/") for key in self.expected
                 if key.startswith("licenses/numpy/")}
        paths.update(str(path) for path in self.numpy.files
                     if str(path).startswith(self.metadata_dir + "/")
                     and Path(str(path)).name in ("METADATA", "RECORD", "WHEEL"))
        for relative in paths:
            target = site / relative
            target.parent.mkdir(parents=True, exist_ok=True)
            shutil.copyfile(self.numpy.locate_file(relative), target)
        return site, PathDistribution(site / self.metadata_dir)

    def test_actual_compiled_host_contains_exact_license_inventory(self):
        target = self.root / "real-build"
        completed = subprocess.run([sys.executable, "-B", str(ROOT / "tools/build_firefox_native_host.py"),
                                    "--output-dir", str(target)], cwd=ROOT, capture_output=True,
                                   text=True, timeout=150)
        self.assertEqual(completed.returncode, 0, completed.stderr)
        result = json.loads(completed.stdout)
        receipt = json.loads((target / "build-receipt.json").read_text())
        self.assertEqual(result["license_files"], len(self.expected))
        self.assertEqual(set(receipt["license_files_sha256"]), set(self.expected))
        for name, original in self.expected.items():
            self.assertEqual((target / name).read_bytes(), original)
            self.assertEqual(receipt["license_files_sha256"][name], BUILDER.digest(original))
        message = json.dumps({"schema": "are.firefox-native-device.v1", "id": 1,
                              "command": "describe"}).encode()
        runtime = subprocess.run([str(target / "run-host"), str(target / "space.arelogic.softwaregpu.json"),
                                  "are-softwaregpu-diagnostics@arelogic.space"],
                                 input=struct.pack("=I", len(message)) + message,
                                 capture_output=True, timeout=20)
        self.assertEqual(runtime.returncode, 0, runtime.stderr)
        stream = io.BytesIO(runtime.stdout)
        size = struct.unpack("=I", stream.read(4))[0]
        reply = json.loads(stream.read(size))
        self.assertEqual(stream.read(), b"")
        self.assertTrue(reply["ok"], reply)
        self.assertEqual(reply["device"]["kind"], "cpu-software")
        self.assertEqual(reply["device"]["binary_sha256"], receipt["binary_sha256"])
        self.assertEqual(reply["receipt"]["native_draw_calls"], 0)

    def test_missing_numpy_primary_license_is_an_explicit_failure(self):
        site, metadata = self.metadata_copy("missing-primary")
        (site / self.primary_relative).unlink()
        with self.assertRaisesRegex(ValueError, "LICENSE_FILE_MISSING_OR_INVALID"):
            BUILDER.collect_license_sources(ROOT, metadata, self.bundled)

    def test_numpy_license_alone_does_not_replace_bundled_library_terms(self):
        site, metadata = self.metadata_copy("missing-bundled-terms")
        primary = site / self.primary_relative
        primary.write_text(primary.read_text().split("\n----\n", 1)[0])
        with self.assertRaisesRegex(ValueError, "NUMPY_BUNDLED_LIBRARY_TERMS_MISSING"):
            BUILDER.collect_license_sources(ROOT, metadata, ["libopenblas64_.so"])

    def test_missing_component_license_is_not_hidden_by_metadata_filtering(self):
        site, metadata = self.metadata_copy("missing-component")
        (site / "numpy/random/LICENSE.md").unlink()
        with self.assertRaisesRegex(ValueError, "LICENSE_FILE_MISSING_OR_INVALID"):
            BUILDER.collect_license_sources(ROOT, metadata, self.bundled)

    def test_missing_declared_license_is_an_explicit_failure(self):
        site, metadata = self.metadata_copy("missing-declared")
        meta = site / self.metadata_dir / "METADATA"
        meta.write_text("License-File: missing-license.txt\n" + meta.read_text())
        with self.assertRaisesRegex(ValueError, "NUMPY_DECLARED_LICENSE_MISSING"):
            BUILDER.collect_license_sources(ROOT, PathDistribution(site / self.metadata_dir), self.bundled)

    def test_unknown_bundled_library_is_not_relabelled(self):
        with self.assertRaisesRegex(ValueError, "NUMPY_BUNDLED_LIBRARY_LICENSE_UNSUPPORTED"):
            BUILDER.collect_license_sources(ROOT, self.numpy, ["lib-unreviewed-runtime.so"])

    def test_required_project_notice_cannot_be_omitted(self):
        project = self.root / "missing-project-notice"
        project.mkdir()
        shutil.copyfile(ROOT / "LICENSE.md", project / "LICENSE.md")
        with self.assertRaisesRegex(ValueError, "LICENSE_FILE_MISSING_OR_INVALID"):
            BUILDER.collect_license_sources(project, self.numpy, self.bundled)
        (project / "NOTICE").write_text("A file without the project's required notice.\n")
        with self.assertRaisesRegex(ValueError, "NATIVE_HOST_REQUIRED_NOTICE_MISSING"):
            BUILDER.collect_license_sources(project, self.numpy, self.bundled)


if __name__ == "__main__":
    unittest.main(verbosity=2)
