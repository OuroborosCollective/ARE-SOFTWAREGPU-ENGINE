import hashlib
import json
import os
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

from tools import unreal_asset_probe as probe
from tools.unreal_asset_probe import (
    UASSET_MAGIC,
    UnrealPreflightError,
    inspect_directory,
    main,
)


PROBE_ROOT = Path(probe.__file__).resolve().parents[1]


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


class UnrealShaderLexicalProbeTest(unittest.TestCase):
    """Artificial syntax fixtures exercise real file reads and CLI processes.

    These are recognizer regressions, not compiled shaders or real UAsset
    packages. Original licensed shader coverage lives in the reference suite.
    Only the explicitly isolated include-budget knobs use test doubles.
    """

    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)
        self.base = Path(self.tmp.name)
        self.root = self.base / "input"
        self.root.mkdir()
        self.output = self.base / "receipt.json"

    def write(self, name, data):
        path = self.root / name
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_bytes(data)
        return path

    def cli(self, *, timeout=30):
        environment = dict(os.environ, PYTHONPATH=str(PROBE_ROOT))
        return subprocess.run(
            [sys.executable, "-m", "tools.unreal_asset_probe", str(self.root),
             "--output", str(self.output)],
            cwd=PROBE_ROOT, env=environment, capture_output=True, text=True,
            timeout=timeout, check=False,
        )

    def assert_offline_only(self, receipt):
        self.assertEqual(receipt["protocol"], "are.unreal-preflight.v1")
        self.assertEqual(receipt["analysis_version"], 2)
        self.assertEqual(receipt["authority"], "offline-derived")
        for flag in ("renderer_admission", "shader_compilation", "package_parsing"):
            self.assertIs(receipt[flag], False, flag)

    def assert_source_contract(self, source):
        self.assertEqual(source["analysis_version"], 2)
        self.assertEqual(source["analysis_mode"], "lexical-unpreprocessed")
        self.assertIs(source["conditional_evaluation"], False)
        self.assertEqual(source["hlsl_entrypoint_semantics"],
                         "syntax-candidate-not-compiled-or-bound")
        self.assertEqual(source["include_count"], len(source["includes"]))
        for include in source["includes"]:
            self.assertEqual(include["resolution"], "not_attempted")
            self.assertIs(include["conditional_evaluation"], False)
            self.assertIsNot(include.get("active"), True)

    def test_umap_junk_fails_api_and_cli_without_rewriting_inputs_or_receipt(self):
        source = self.write("Content/Bad.umap", b"not-an-unreal-package")
        self.output.write_bytes(b"previous receipt stays intact\n")
        before = source.read_bytes()
        with self.assertRaisesRegex(UnrealPreflightError, "UNREAL_UASSET_MAGIC"):
            inspect_directory(self.root)
        result = self.cli()
        self.assertEqual(result.returncode, 2, result.stderr)
        self.assertIn("UNREAL_PREFLIGHT_REJECTED:UNREAL_UASSET_MAGIC", result.stderr)
        self.assertEqual(source.read_bytes(), before)
        self.assertEqual(self.output.read_bytes(), b"previous receipt stays intact\n")

    def test_legacy_tag_is_signature_evidence_only_for_uasset_and_umap(self):
        # A tag plus opaque fixture bytes is deliberately not a valid package.
        payload = UASSET_MAGIC + b"synthetic signature fixture, no exports"
        self.write("Content/Map.umap", payload)
        self.write("Content/Object.uasset", payload)
        receipt = inspect_directory(self.root)
        self.assert_offline_only(receipt)
        self.assertEqual(receipt["recognized_asset_count"], 2)
        for record in receipt["assets"]:
            self.assertEqual(record["signature"], "uasset-package-magic")
            self.assertEqual(record["recognition_basis"], "extension+legacy-package-tag")
            self.assertEqual(record["sha256"], hashlib.sha256(payload).hexdigest())
            self.assertEqual(record["logical_type_hints_basis"], "filename-heuristic")

    def test_comments_and_strings_alone_cannot_admit_shader_source(self):
        spoofed = {
            "block_comment": b'/*\n#include "/Engine/Hidden.ush"\n'
                             b'float4 FakePS(float2 uv) { return 1; }\n*/\n',
            "line_comment": b'// #include "/Engine/Hidden.ush"\n'
                            b'// float4 FakePS(float2 uv) { return 1; }\n',
            "quoted_string": b'const char* note = "/Engine/Hidden.ush '
                             b'#include float4 FakePS(float2 uv) { return 1; }";\n',
            "escaped_quote": b'const char* note = "escaped \\" /Material/Fake.ush '
                             b'float4 FakePS(float2 uv) { return 1; }";\n',
        }
        for name, contents in spoofed.items():
            with self.subTest(name=name):
                path = self.write("Shaders/Fake.usf", contents)
                with self.assertRaisesRegex(UnrealPreflightError,
                                            "UNREAL_SHADER_SOURCE_MARKERS"):
                    inspect_directory(self.root)
                self.assertEqual(path.read_bytes(), contents)

    def test_accepted_directive_does_not_make_comment_or_string_markers_real(self):
        self.write("Shaders/Defines.ush", b'#define KEEP 1\n'
                   b'/*\n#include "/Engine/Comment.ush"\n'
                   b'float4 FakePS(float2 uv) { return 1; }\n*/\n'
                   b'const char* note = "/Material/String.ush float4 FakeVS() { }";\n'
                   b'// #include "/Engine/Line.ush"\n')
        source = inspect_directory(self.root)["shaders"][0]["source"]
        self.assertEqual(source["include_count"], 0)
        self.assertEqual(source["markers"], {
            "ue_shader_include": False, "hlsl_entrypoint": False,
            "preprocessor": True,
        })
        self.assert_source_contract(source)

    def test_include_token_boundary_and_spaced_directive(self):
        self.write("Shaders/Boundary.usf", b'#include_not "/Engine/Fake.ush"\n'
                   b'#included "AlsoFake.ush"\n# include "Real.ush"\n')
        source = inspect_directory(self.root)["shaders"][0]["source"]
        self.assertEqual(source["include_count"], 1)
        self.assertEqual([(item["line"], item["path"]) for item in source["includes"]],
                         [(3, "Real.ush")])
        self.assertIs(source["markers"]["ue_shader_include"], False)
        self.assert_source_contract(source)

    def test_include_operands_and_false_conditional_claims_via_real_cli(self):
        contents = (b'/* leading comment */ # include "Local.ush"\n'
                    b'# include <Common/Shared.ush>\n'
                    b'#include "/Engine/Private/Common.ush"\n'
                    b'#include GENERATED_HEADER\n#if 0\n'
                    b'#include "/Material/Hidden.ush"\n#endif\n')
        path = self.write("Shaders/Includes.usf", contents)
        result = self.cli()
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt_bytes = self.output.read_bytes()
        receipt = json.loads(receipt_bytes)
        self.assert_offline_only(receipt)
        record = receipt["shaders"][0]
        self.assertEqual(record["recognition_basis"], "extension+lexical-source")
        self.assertEqual(record["sha256"], hashlib.sha256(contents).hexdigest())
        source = record["source"]
        self.assert_source_contract(source)
        self.assertEqual(source["lines"], 7)
        expected = [
            (1, '"Local.ush"', "quoted", "Local.ush", "relative"),
            (2, '<Common/Shared.ush>', "angle", "Common/Shared.ush", "relative"),
            (3, '"/Engine/Private/Common.ush"', "quoted",
             "/Engine/Private/Common.ush", "virtual"),
            (4, "GENERATED_HEADER", "macro", None, "unresolved"),
            (6, '"/Material/Hidden.ush"', "quoted", "/Material/Hidden.ush", "virtual"),
        ]
        self.assertEqual([
            (item["line"], item["operand"], item["kind"], item["path"], item["path_class"])
            for item in source["includes"]
        ], expected)
        # The #if 0 include is lexical evidence, never an active/resolved include.
        self.assertIs(source["includes"][-1]["conditional_evaluation"], False)
        self.assertIsNot(source["includes"][-1].get("active"), True)
        self.assertEqual(path.read_bytes(), contents)
        self.assertEqual(sorted(p.relative_to(self.root).as_posix()
                                for p in self.root.rglob("*") if p.is_file()),
                         ["Shaders/Includes.usf"])
        again = self.cli()
        self.assertEqual(again.returncode, 0, again.stderr)
        self.assertEqual(self.output.read_bytes(), receipt_bytes)

    def test_line_splicing_retains_physical_start_lines_for_crlf_and_lf(self):
        for newline in (b"\n", b"\r\n"):
            with self.subTest(newline=newline):
                contents = newline.join([
                    b"// header", b"#inc\\", b"lude \\",
                    b'  "/Engine/Private/Joined.ush"', b'# include "Local.ush"',
                    b"float4 MainPS(float2 uv) : SV_Target { return 1; }", b"",
                ])
                path = self.write("Shaders/Spliced.usf", contents)
                source = inspect_directory(self.root)["shaders"][0]["source"]
                self.assertEqual(source["lines"], 6)
                self.assertEqual(source["include_count"], 2)
                self.assertEqual([(item["line"], item["path"])
                                  for item in source["includes"]],
                                 [(2, "/Engine/Private/Joined.ush"), (5, "Local.ush")])
                self.assertIs(source["markers"]["hlsl_entrypoint"], True)
                self.assert_source_contract(source)
                self.assertEqual(path.read_bytes(), contents)

    def test_spliced_line_comment_hides_next_physical_directive(self):
        contents = (b'// the comment continues \\\r\n'
                    b'#include "/Engine/Hidden.ush"\r\n'
                    b'# include "Visible.ush"\r\n')
        self.write("Shaders/Comment.ush", contents)
        source = inspect_directory(self.root)["shaders"][0]["source"]
        self.assertEqual(source["include_count"], 1)
        self.assertEqual([(item["line"], item["path"]) for item in source["includes"]],
                         [(3, "Visible.ush")])
        self.assertIs(source["markers"]["ue_shader_include"], False)
        self.assertEqual(source["lines"], 3)

    def test_multiline_comment_preserves_directive_and_angle_header_context(self):
        cases = [
            (b'#include /* first\n second */ "Local.ush"\n',
             "quoted", "Local.ush"),
            (b'# /* first\n second */ include "Local.ush"\n',
             "quoted", "Local.ush"),
            (b'#include /* first\n second */ <Common//Shared.ush>\n',
             "angle", "Common//Shared.ush"),
            (b'# /* first\n second */ include <Common/*Literal*/Shared.ush>\n',
             "angle", "Common/*Literal*/Shared.ush"),
        ]
        for contents, kind, literal in cases:
            with self.subTest(contents=contents):
                path = self.write("Shaders/CommentedInclude.ush", contents)
                result = self.cli()
                self.assertEqual(result.returncode, 0, result.stderr)
                receipt = json.loads(self.output.read_bytes())
                self.assert_offline_only(receipt)
                source = receipt["shaders"][0]["source"]
                self.assert_source_contract(source)
                self.assertEqual(source["include_count"], 1)
                include = source["includes"][0]
                self.assertEqual((include["line"], include["kind"], include["path"]),
                                 (1, kind, literal))
                self.assertEqual(include["path_class"], "relative")
                self.assertEqual(source["lines"], 2)
                self.assertEqual(path.read_bytes(), contents)

    def test_multiline_comment_in_macro_cannot_create_an_include_directive(self):
        contents = (b'#define KEEP /* first\n second */ '
                    b'#include "/Engine/NotActuallyIncluded.ush"\nKEEP\n')
        path = self.write("Shaders/MacroComment.ush", contents)
        result = self.cli()
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt = json.loads(self.output.read_bytes())
        self.assert_offline_only(receipt)
        source = receipt["shaders"][0]["source"]
        self.assert_source_contract(source)
        self.assertEqual(source["include_count"], 0)
        self.assertIs(source["markers"]["ue_shader_include"], False)
        self.assertIs(source["markers"]["preprocessor"], True)
        self.assertEqual(source["lines"], 3)
        self.assertEqual(path.read_bytes(), contents)

    def test_pure_hlsl_function_is_syntax_evidence_without_compilation(self):
        contents = (b"float4 MainPS(float2 uv : TEXCOORD0) : SV_Target\n"
                    b"{ return float4(uv, 0, 1); }\n")
        self.write("Shaders/Pure.usf", contents)
        result = self.cli()
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt = json.loads(self.output.read_bytes())
        self.assert_offline_only(receipt)
        source = receipt["shaders"][0]["source"]
        self.assertEqual(source["markers"], {
            "hlsl_entrypoint": True, "preprocessor": False, "ue_shader_include": False,
        })
        self.assertEqual(source["include_count"], 0)
        self.assert_source_contract(source)

    def test_struct_return_function_is_syntax_evidence_without_directives(self):
        contents = (b"struct Result { float4 position : SV_Position; };\n"
                    b"Result Main(float4 p : POSITION)\n"
                    b"{ Result r; r.position = p; return r; }\n")
        path = self.write("Shaders/StructReturn.usf", contents)
        result = self.cli()
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt = json.loads(self.output.read_bytes())
        self.assert_offline_only(receipt)
        source = receipt["shaders"][0]["source"]
        self.assert_source_contract(source)
        self.assertEqual(source["markers"], {
            "hlsl_entrypoint": True, "preprocessor": False, "ue_shader_include": False,
        })
        self.assertEqual(source["include_count"], 0)
        self.assertEqual(path.read_bytes(), contents)

    def test_diagnostic_text_is_raw_and_cannot_consume_the_following_directive(self):
        messages = [
            b"This platform doesn't support this shader",
            b'Unmatched " and float4 FakePS() { return 1; }',
            b'/* #include "/Engine/NotActuallyIncluded.ush"',
        ]
        for directive in (b"error", b"warning"):
            for message in messages:
                with self.subTest(directive=directive, message=message):
                    contents = (b"#if 0\n#" + directive + b" " + message
                                + b'\n#endif\n#include "Visible.ush"\n')
                    path = self.write("Shaders/Diagnostic.ush", contents)
                    result = self.cli()
                    self.assertEqual(result.returncode, 0, result.stderr)
                    receipt = json.loads(self.output.read_bytes())
                    self.assert_offline_only(receipt)
                    source = receipt["shaders"][0]["source"]
                    self.assert_source_contract(source)
                    self.assertEqual(source["markers"], {
                        "hlsl_entrypoint": False, "preprocessor": True,
                        "ue_shader_include": False,
                    })
                    self.assertEqual([(item["line"], item["kind"], item["path"])
                                      for item in source["includes"]],
                                     [(4, "quoted", "Visible.ush")])
                    self.assertEqual(source["lines"], 4)
                    self.assertEqual(path.read_bytes(), contents)

    def test_warning_alone_is_a_preprocessor_marker_without_compilation(self):
        contents = b"#warning This shader needs a supported platform\n"
        self.write("Shaders/Warning.ush", contents)
        result = self.cli()
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt = json.loads(self.output.read_bytes())
        self.assert_offline_only(receipt)
        source = receipt["shaders"][0]["source"]
        self.assert_source_contract(source)
        self.assertEqual(source["markers"], {
            "hlsl_entrypoint": False, "preprocessor": True, "ue_shader_include": False,
        })
        self.assertEqual(source["include_count"], 0)

    def test_diagnostic_exception_does_not_relax_ordinary_literal_validation(self):
        invalid_sources = [
            b'#define KEEP 1\nconst char* text = "unterminated;\n',
            b"#define KEEP 1\nint code = 'unterminated;\n",
            b'#include "Local.ush\n',
            b"#warning_extra This doesn't belong to warning\n#define KEEP 1\n",
            b"#error_extra This doesn't belong to error\n#define KEEP 1\n",
        ]
        for contents in invalid_sources:
            with self.subTest(contents=contents):
                path = self.write("Shaders/BadLiteral.ush", contents)
                result = self.cli()
                self.assertEqual(result.returncode, 2, result.stderr)
                self.assertIn("UNREAL_PREFLIGHT_REJECTED:UNREAL_SHADER_SOURCE_LEXICAL",
                              result.stderr)
                self.assertFalse(self.output.exists())
                self.assertEqual(path.read_bytes(), contents)

    def test_long_incomplete_function_terminates_within_cli_deadline(self):
        # A termination guard, not a microbenchmark or throughput claim.
        contents = b"#define KEEP 1\nfloat4 Main()" + b" " * 200000 + b"x\n"
        source_file = self.write("Shaders/Incomplete.usf", contents)
        result = self.cli(timeout=5)
        self.assertEqual(result.returncode, 0, result.stderr)
        receipt = json.loads(self.output.read_bytes())
        self.assert_offline_only(receipt)
        source = receipt["shaders"][0]["source"]
        self.assertIs(source["markers"]["hlsl_entrypoint"], False)
        self.assertIs(source["markers"]["preprocessor"], True)
        self.assertEqual(source_file.read_bytes(), contents)

    def test_macro_replacement_or_control_flow_cannot_claim_function_declaration(self):
        sources = [
            b"#define MAKE_FN float4 FakePS(float2 uv) { return 1; }\n",
            b"#define READY 1\nreturn Main();\n",
            b"#define READY 1\nelse if (flag) { }\n",
        ]
        for contents in sources:
            with self.subTest(contents=contents):
                path = self.write("Shaders/Macro.ush", contents)
                result = self.cli()
                self.assertEqual(result.returncode, 0, result.stderr)
                receipt = json.loads(self.output.read_bytes())
                self.assert_offline_only(receipt)
                source = receipt["shaders"][0]["source"]
                self.assertIs(source["markers"]["preprocessor"], True)
                self.assertIs(source["markers"]["hlsl_entrypoint"], False)
                self.assertEqual(path.read_bytes(), contents)

    def test_conventional_prefix_hints_are_explicitly_filename_heuristics(self):
        expected = {
            "SM_Rock": "static-mesh", "SK_Hero": "skeletal-mesh",
            "M_Brick": "material", "MI_Brick": "material-instance",
            "T_Albedo": "texture", "SKEL_Hero": "skeleton",
            "AS_Walk": "animation", "BP_Door": "blueprint",
        }
        for name in expected:
            self.write(f"Content/{name}.uasset", UASSET_MAGIC + b"signature fixture")
        for name in ("SmallThing", "ASSET_Lamp", "Mask", "BPlant"):
            self.write(f"Content/{name}.uasset", UASSET_MAGIC + b"signature fixture")
        receipt = inspect_directory(self.root)
        self.assert_offline_only(receipt)
        for record in receipt["assets"]:
            name = Path(record["path"]).stem
            with self.subTest(name=name):
                self.assertEqual(record["logical_type_hints"],
                                 [expected[name]] if name in expected else [])
                self.assertEqual(record["logical_type_hints_basis"], "filename-heuristic")
                self.assertEqual(record["recognition_basis"], "extension+legacy-package-tag")

    def test_per_file_include_budget_boundary_on_real_files(self):
        contents = b'#include "Repeated.ush"\n'
        path = self.write("Shaders/Bounded.ush", contents * 2)
        # This isolated quota knob replaces no file access or analysis result.
        with patch.object(probe, "MAX_INCLUDES_PER_FILE", 2, create=True):
            self.assertEqual(inspect_directory(self.root)["shaders"][0]
                             ["source"]["include_count"], 2)
            path.write_bytes(contents * 3)
            with self.assertRaisesRegex(UnrealPreflightError,
                                        "UNREAL_SHADER_INCLUDE_COUNT_LIMIT"):
                inspect_directory(self.root)
        self.assertEqual(path.read_bytes(), contents * 3)

    def test_total_include_budget_boundary_across_real_files(self):
        contents = b'#include "Repeated.ush"\n'
        self.write("Shaders/A.ush", contents)
        path = self.write("Shaders/B.ush", contents)
        # Only the total budget is reduced; the scanner and filesystem are real.
        with patch.object(probe, "MAX_TOTAL_INCLUDES", 2, create=True):
            self.assertEqual(sum(item["source"]["include_count"] for item in
                                 inspect_directory(self.root)["shaders"]), 2)
            path.write_bytes(contents * 2)
            with self.assertRaisesRegex(UnrealPreflightError,
                                        "UNREAL_TOTAL_INCLUDE_COUNT_LIMIT"):
                inspect_directory(self.root)
        self.assertEqual(path.read_bytes(), contents * 2)

    def test_default_include_budget_is_enforced_by_real_cli(self):
        # 8192 is the public per-source cap, checked without patched constants.
        contents = b'#include "Repeated.ush"\n' * 8193
        path = self.write("Shaders/TooMany.ush", contents)
        result = self.cli()
        self.assertEqual(result.returncode, 2, result.stderr)
        self.assertIn("UNREAL_PREFLIGHT_REJECTED:UNREAL_SHADER_INCLUDE_COUNT_LIMIT",
                      result.stderr)
        self.assertFalse(self.output.exists())
        self.assertEqual(path.read_bytes(), contents)


if __name__ == "__main__":
    unittest.main()
