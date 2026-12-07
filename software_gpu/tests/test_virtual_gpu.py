"""Parser/loader environment contracts; fixtures never certify a GPU runtime."""
import json
from pathlib import Path
import runpy
import tempfile
import unittest

SOURCE = Path(__file__).resolve().parents[1] / "drivers/virtual_gpu.py"
NAME = "ARE SoftwareGPU (experimental headless CPU)"
SUMMARY = f"Devices:\n========\nGPU0:\n apiVersion = 1.0.0\n vendorID = 0x0000\n deviceID = 0x0000\n deviceType = PHYSICAL_DEVICE_TYPE_CPU\n deviceName = {NAME}\n"


class TestVirtualGPU(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.api = runpy.run_path(str(SOURCE))

    def test_device_identity_rejects_spoof_and_multiple_adapters(self):
        verify = self.api["verify_identity"]
        library = Path("/trusted/libare_weighted.so")
        log = f'Using "{NAME}" with driver: "{library}"'
        self.assertEqual(verify(SUMMARY, log, library)["device_type"], "CPU")
        for bad in (SUMMARY.replace("0x0000", "0x10de", 1),
                    SUMMARY.replace("PHYSICAL_DEVICE_TYPE_CPU", "PHYSICAL_DEVICE_TYPE_DISCRETE_GPU"),
                    SUMMARY + "GPU1:\n", SUMMARY.replace(NAME, "llvmpipe"),
                    SUMMARY + f" deviceName = {NAME}\n"):
            with self.subTest(bad=bad), self.assertRaises(ValueError):
                verify(bad, log, library)
        with self.assertRaises(ValueError):
            verify(SUMMARY, log.replace(str(library), "/other/libare_weighted.so"), library)

    def test_explicit_child_env_does_not_inherit_training_or_other_icds(self):
        env = self.api["child_environment"]
        base = {"VK_ADD_DRIVER_FILES": "other", "VK_LOADER_DRIVERS_SELECT": "other",
                "VK_LOADER_DRIVERS_DISABLE": "*", "ARE_LEARNING_DB": "old.db",
                "ARE_REFINEMENT_MODE": "apply", "ARE_VK_RECEIPTS": "old.jsonl", "PATH": "x"}
        manifest = Path("/trusted/are.json")
        result = env(manifest, base=base)
        self.assertEqual(result["VK_DRIVER_FILES"], str(manifest))
        self.assertEqual(result["VK_ICD_FILENAMES"], str(manifest))
        self.assertEqual(result["ARE_LEARNING_DB"], "off")
        for key in ("VK_ADD_DRIVER_FILES", "VK_LOADER_DRIVERS_SELECT", "VK_LOADER_DRIVERS_DISABLE",
                    "ARE_REFINEMENT_MODE", "ARE_VK_RECEIPTS"):
            self.assertNotIn(key, result)
        self.assertEqual(base["ARE_LEARNING_DB"], "old.db")
        with tempfile.TemporaryDirectory() as root:
            db = Path(root) / "weights.sqlite3"
            self.assertEqual(env(manifest, base=base, learning_db=db)["ARE_LEARNING_DB"], str(db.resolve()))
            with self.assertRaises(ValueError):
                env(manifest, base=base, learning_db=db, apply_only=True)
            receipt = Path(root) / "draws.jsonl"
            self.assertEqual(env(manifest, base=base, learning_db=db, receipts=receipt)["ARE_VK_RECEIPTS"], str(receipt.resolve()))
            with self.assertRaises(ValueError):
                env(manifest, base=base, learning_db=db, receipts=db)
            receipt.touch()
            with self.assertRaises(ValueError):
                env(manifest, base=base, receipts=receipt)
            db.touch()  # path validation only, not a valid weight database
            self.assertEqual(env(manifest, base=base, learning_db=db, apply_only=True)["ARE_REFINEMENT_MODE"], "apply")

    def test_manifest_admits_only_explicit_local_bundle(self):
        validate = self.api["validate_bundle"]
        with tempfile.TemporaryDirectory() as root:
            root = Path(root).resolve()
            library = root / "libare_weighted.so"
            library.write_bytes(b"not a real ICD; path fixture only")
            manifest = root / "are.json"
            data = {"file_format_version": "1.0.0", "ICD": {"library_path": str(library), "api_version": "1.0.0"}}
            manifest.write_text(json.dumps(data))
            self.assertEqual(validate(root), (manifest, library))
            for path in ("libare_weighted.so", str(root.parent / library.name), str(root / "other.so")):
                data["ICD"]["library_path"] = path
                manifest.write_text(json.dumps(data))
                with self.assertRaises(ValueError):
                    validate(root)


if __name__ == "__main__":
    unittest.main()
