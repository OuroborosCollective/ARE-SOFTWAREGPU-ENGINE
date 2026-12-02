import hashlib
import json
import os
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from tools.unreal_asset_probe import (
    UASSET_MAGIC,
    UnrealPreflightError,
    inspect_directory,
    main,
)


class UnrealAssetProbeTest(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.root = Path(self.tmp.name)

    def write(self, name, data):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return path

    def test_recognizes_assets_and_shader_sources_with_provenance(self):
        package = self.write("Content/Characters/Hero_SkeletalMesh.uasset", UASSET_MAGIC + b"package")
        self.write("Content/Characters/Hero_SkeletalMesh.uexp", b"export")
        shader = self.write(
            "Shaders/Hero.usf",
            b'#include "/Engine/Private/Common.ush"\nfloat4 MainPS(float2 uv) { return 1; }\n',
        )
        self.write("Shaders/Common.ush", b"#define HERO_SHADER 1\n")
        receipt = inspect_directory(self.root)
        self.assertEqual(receipt["protocol"], "are.unreal-preflight.v1")
        self.assertEqual(receipt["authority"], "offline-derived")
        self.assertFalse(receipt["renderer_admission"])
        self.assertFalse(receipt["shader_compilation"])
        self.assertEqual(receipt["recognized_asset_count"], 2)
        self.assertEqual(receipt["recognized_shader_count"], 2)
        self.assertEqual([item["path"] for item in receipt["files"]], [
            "Content/Characters/Hero_SkeletalMesh.uasset",
            "Content/Characters/Hero_SkeletalMesh.uexp",
            "Shaders/Common.ush",
            "Shaders/Hero.usf",
        ])
        package_record = receipt["assets"][0]
        self.assertEqual(package_record["signature"], "uasset-package-magic")
        self.assertEqual(package_record["sha256"], hashlib.sha256(package.read_bytes()).hexdigest())
        self.assertEqual(receipt["shaders"][1]["source"]["include_count"], 1)
        self.assertTrue(receipt["shaders"][1]["source"]["markers"]["hlsl_entrypoint"])
        self.assertEqual(receipt, json.loads(json.dumps(receipt, sort_keys=True)))
        self.assertEqual(receipt, inspect_directory(self.root))
        self.assertEqual(shader.read_bytes()[:8], b'#include')

    def test_shader_bytecode_is_opaque_and_not_executed(self):
        self.write("DerivedDataCache/Global.ushaderbytecode", b"\x00\x01opaque")
        receipt = inspect_directory(self.root)
        self.assertEqual(receipt["shaders"][0]["shader_bytecode"], "opaque-unparsed")
        self.assertFalse(receipt["shader_compilation"])

    def test_uasset_magic_mismatch_fails_closed(self):
        self.write("Content/Bad.uasset", b"not-a-uasset")
        with self.assertRaisesRegex(UnrealPreflightError, "UNREAL_UASSET_MAGIC"):
            inspect_directory(self.root)

    def test_shader_source_without_unreal_markers_fails_closed(self):
        self.write("Shaders/Bad.usf", b"plain text without shader markers")
        with self.assertRaisesRegex(UnrealPreflightError, "UNREAL_SHADER_SOURCE_MARKERS"):
            inspect_directory(self.root)

    def test_unknown_files_are_ignored_and_sorted(self):
        self.write("z.txt", b"ignored")
        self.write("a.json", b"ignored")
        receipt = inspect_directory(self.root)
        self.assertEqual(receipt["files"], [])
        self.assertEqual(receipt["ignored_files"], ["a.json", "z.txt"])

    def test_symlink_is_rejected(self):
        target = self.write("target.uasset", UASSET_MAGIC + b"package")
        link = self.root / "link.uasset"
        link.symlink_to(target)
        with self.assertRaisesRegex(UnrealPreflightError, "UNREAL_SYMLINK_UNSUPPORTED"):
            inspect_directory(self.root)

    def test_symlink_root_is_rejected_before_resolution(self):
        target = self.root / "target"
        target.mkdir()
        (target / "Hero.uasset").write_bytes(UASSET_MAGIC + b"package")
        alias = self.root / "alias"
        alias.symlink_to(target, target_is_directory=True)
        with self.assertRaisesRegex(UnrealPreflightError, "UNREAL_ROOT_INVALID"):
            inspect_directory(alias)

    def test_scan_permission_error_fails_closed(self):
        def inaccessible(_root, *, onerror, followlinks):
            onerror(PermissionError("inaccessible subtree"))
            return iter(())

        with patch("tools.unreal_asset_probe.os.walk", side_effect=inaccessible):
            with self.assertRaisesRegex(UnrealPreflightError, "UNREAL_SCAN_FAILED"):
                inspect_directory(self.root)

    def test_file_count_limit_is_enforced(self):
        self.write("one.txt", b"ignored")
        self.write("two.txt", b"ignored")
        with patch("tools.unreal_asset_probe.MAX_FILES", 1):
            with self.assertRaisesRegex(UnrealPreflightError, "UNREAL_FILE_COUNT_LIMIT"):
                inspect_directory(self.root)

    def test_total_byte_budget_is_checked_before_opening_a_file(self):
        self.write("Hero.uasset", UASSET_MAGIC + b"package")
        with patch("tools.unreal_asset_probe.MAX_TOTAL_BYTES", 1), \
                patch.object(Path, "open", side_effect=AssertionError("must reject before reading")):
            with self.assertRaisesRegex(UnrealPreflightError, "UNREAL_TOTAL_SIZE_LIMIT"):
                inspect_directory(self.root)

    def test_cli_writes_receipt_without_rewriting_input(self):
        input_root = self.root / "input"
        input_root.mkdir()
        source = input_root / "Content" / "Hero.uasset"
        source.parent.mkdir(parents=True)
        source.write_bytes(UASSET_MAGIC + b"package")
        before = source.read_bytes()
        output = self.root / "receipt.json"
        self.assertEqual(main([str(input_root), "--output", str(output)]), 0)
        self.assertEqual(source.read_bytes(), before)
        self.assertEqual(json.loads(output.read_text())["protocol"], "are.unreal-preflight.v1")

    def test_cli_rejects_missing_directory(self):
        from contextlib import redirect_stderr
        from io import StringIO

        error = StringIO()
        with redirect_stderr(error):
            self.assertEqual(main([str(self.root / "missing")]), 2)
        self.assertIn("UNREAL_PREFLIGHT_REJECTED", error.getvalue())

    def test_cli_rejects_existing_and_dangling_output_symlinks(self):
        from contextlib import redirect_stderr
        from io import StringIO

        input_root = self.root / "input"
        input_root.mkdir()
        (input_root / "Hero.uasset").write_bytes(UASSET_MAGIC + b"package")
        target = self.root / "kept.json"
        target.write_text("keep", encoding="utf-8")
        outputs = [self.root / "existing.json", self.root / "dangling.json"]
        outputs[0].symlink_to(target)
        outputs[1].symlink_to(self.root / "absent.json")
        for output in outputs:
            error = StringIO()
            with redirect_stderr(error):
                self.assertEqual(main([str(input_root), "--output", str(output)]), 2)
            self.assertIn("UNREAL_PREFLIGHT_REJECTED:UNREAL_OUTPUT_INVALID", error.getvalue())
        self.assertEqual(target.read_text(encoding="utf-8"), "keep")

    def test_cli_never_overwrites_input_file_or_hardlink_alias(self):
        from contextlib import redirect_stderr
        from io import StringIO

        input_root = self.root / "input"
        input_root.mkdir()
        source = input_root / "Hero.uasset"
        original = UASSET_MAGIC + b"package"
        source.write_bytes(original)
        hardlink = self.root / "receipt-link.json"
        os.link(source, hardlink)
        for output in (source, hardlink):
            error = StringIO()
            with redirect_stderr(error):
                self.assertEqual(main([str(input_root), "--output", str(output)]), 2)
            self.assertIn("UNREAL_OUTPUT_INVALID", error.getvalue())
            self.assertEqual(source.read_bytes(), original)


if __name__ == "__main__":
    unittest.main()
