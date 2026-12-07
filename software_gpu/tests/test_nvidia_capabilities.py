"""Synthetic sysfs trees test classification only; the live probe is separate."""
import json
from pathlib import Path
import runpy
import subprocess
import sys
import tempfile
import unittest

SOURCE = Path(__file__).resolve().parents[1] / "drivers" / "nvidia_capabilities.py"


class TestNvidiaCapabilities(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.scan = staticmethod(runpy.run_path(str(SOURCE))["_scan_pci"])

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)
        self.pci = self.root / "pci"
        self.modules = self.root / "module"
        self.pci.mkdir()
        self.modules.mkdir()

    def device(self, bdf, vendor="0x10de", kind="0x030200", module=None):
        path = self.pci / bdf
        path.mkdir()
        for name, value in (("vendor", vendor), ("class", kind), ("device", "0x1234")):
            (path / name).write_text(value + "\n")
        if module:
            target = self.modules / module
            target.mkdir(exist_ok=True)
            driver = path / "driver"
            driver.mkdir()
            (driver / "module").symlink_to(target, target_is_directory=True)
        return path

    @unittest.skipUnless(sys.platform.startswith("linux"), "Linux PCI BDF filesystem names")
    def test_empty_and_non_graphics_devices_are_not_candidates(self):
        self.device("0000:01:00.0", vendor="0x1002")
        self.device("0000:02:00.0", kind="0x040300")
        self.assertEqual(self.scan(self.pci, self.modules), ([], []))

    @unittest.skipUnless(sys.platform.startswith("linux"), "Linux sysfs link fixtures")
    def test_nvdriver_binding_reports_metadata_not_abi_or_render_proof(self):
        self.device("0000:02:00.0", module="nvidia_rs")
        module = self.modules / "nvidia_rs"
        (module / "version").write_text("0.1.0\n")
        (module / "srcversion").write_text("ABCDEF\n")
        (module / "parameters").mkdir()
        (module / "parameters/driver_version").write_text("auto\n")
        devices, errors = self.scan(self.pci, self.modules)
        self.assertEqual(errors, [])
        self.assertEqual(len(devices), 1)
        self.assertEqual(devices[0]["binding"], "nvdriver")
        self.assertEqual(devices[0]["module_version"], "0.1.0")
        self.assertEqual(devices[0]["module_srcversion"], "ABCDEF")
        self.assertEqual(devices[0]["configured_userspace_version"], "auto")

    @unittest.skipUnless(sys.platform.startswith("linux"), "Linux sysfs link fixtures")
    def test_stock_nvidia_nouveau_and_unbound_remain_distinct(self):
        self.device("0000:04:00.0", module="nouveau")
        self.device("0000:03:00.0", module="nvidia")
        self.device("0000:01:00.0")
        devices, errors = self.scan(self.pci, self.modules)
        self.assertEqual(errors, [])
        self.assertEqual([d["binding"] for d in devices], ["unbound", "nvidia", "other"])

    @unittest.skipUnless(sys.platform.startswith("linux"), "Linux sysfs link fixtures")
    def test_bound_driver_without_module_is_other_not_incomplete(self):
        path = self.device("0000:01:00.0")
        builtin = self.root / "builtin-driver"
        builtin.mkdir()
        (path / "driver").symlink_to(builtin, target_is_directory=True)
        devices, errors = self.scan(self.pci, self.modules)
        self.assertEqual(errors, [])
        self.assertEqual(devices[0]["binding"], "other")
        self.assertIsNone(devices[0]["module_name"])

    @unittest.skipUnless(sys.platform.startswith("linux"), "Linux sysfs link fixtures")
    def test_dangling_driver_or_module_links_remain_incomplete(self):
        first = self.device("0000:01:00.0")
        (first / "driver").symlink_to(self.root / "missing-driver")
        second = self.device("0000:02:00.0")
        (second / "driver").mkdir()
        (second / "driver/module").symlink_to(self.modules / "missing-module")
        devices, errors = self.scan(self.pci, self.modules)
        self.assertEqual([d["binding"] for d in devices], ["unknown", "unknown"])
        self.assertEqual(len(errors), 2)

    @unittest.skipUnless(sys.platform.startswith("linux"), "Linux sysfs link fixtures")
    def test_present_nonlink_module_is_invalid_not_builtin(self):
        path = self.device("0000:01:00.0")
        (path / "driver").mkdir()
        (path / "driver/module").mkdir()
        devices, errors = self.scan(self.pci, self.modules)
        self.assertEqual(devices[0]["binding"], "unknown")
        self.assertTrue(errors)

    @unittest.skipUnless(sys.platform.startswith("linux"), "Linux sysfs link fixtures")
    def test_broken_or_external_module_link_is_not_nvdriver(self):
        path = self.device("0000:01:00.0")
        (path / "driver").mkdir()
        outside = self.root / "nvidia_rs"
        outside.mkdir()
        (path / "driver/module").symlink_to(outside, target_is_directory=True)
        devices, errors = self.scan(self.pci, self.modules)
        self.assertEqual(devices[0]["binding"], "unknown")
        self.assertTrue(errors)

    @unittest.skipUnless(sys.platform.startswith("linux"), "Linux PCI BDF filesystem names")
    def test_bad_sysfs_fields_are_not_reported_as_absent_hardware(self):
        self.device("0000:01:00.0", vendor="invalid")
        devices, errors = self.scan(self.pci, self.modules)
        self.assertEqual(devices, [])
        self.assertTrue(errors)

    def test_empty_inventory_missing_root_and_invalid_address_on_every_platform(self):
        self.assertEqual(self.scan(self.pci, self.modules), ([], []))
        self.assertTrue(self.scan(self.root / "missing", self.modules)[1])
        (self.pci / "invalid-pci-address").mkdir()
        devices, errors = self.scan(self.pci, self.modules)
        self.assertEqual(devices, [])
        self.assertEqual(errors, ["invalid-pci-address"])

    def test_live_cli_never_admits_hardware_or_claims_abi(self):
        result = subprocess.run([sys.executable, str(SOURCE)], check=True,
                                capture_output=True, text=True, timeout=30)
        receipt = json.loads(result.stdout)
        self.assertFalse(receipt["hardware_backend_enabled"])
        self.assertFalse(receipt["userspace_abi_verified"])
        self.assertFalse(receipt["loaded_upstream_revision_verified"])
        self.assertFalse(receipt["render_verified"])
        self.assertEqual(receipt["default_backend"], "are-cpu")
        self.assertIn(receipt["status"], {"observed", "no-nvidia-pci-device-visible",
                                          "scan-incomplete", "unsupported-platform"})
        if not sys.platform.startswith("linux"):
            self.assertEqual(receipt["status"], "unsupported-platform")
            self.assertEqual(receipt["visible_devices"], [])


if __name__ == "__main__":
    unittest.main()
