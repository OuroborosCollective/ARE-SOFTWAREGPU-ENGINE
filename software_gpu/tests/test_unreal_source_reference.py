"""Actual CLI recognition of unchanged upstream USF; no shader execution claim."""
import tempfile
from pathlib import Path
import subprocess
import sys
import unittest

from tools.verify_unreal_preflight import ROOT, verify


class UnrealSourceReferenceTests(unittest.TestCase):
    def test_pinned_original_source_and_real_cli_rejections(self):
        with tempfile.TemporaryDirectory() as temp:
            report = verify(Path(temp) / "evidence")
            self.assertEqual(report["actual_cli_invocations"], 4)
            self.assertTrue(report["repeat_receipt_identical"])
            self.assertTrue(report["original_input_bytes_unchanged"])
            self.assertFalse(report["unreal_runtime_executed"])
            self.assertFalse(report["shader_compilation_performed"])
            self.assertFalse(report["material_binding_proven"])

    def test_optimized_interpreter_cannot_claim_evidence_without_assertions(self):
        with tempfile.TemporaryDirectory() as temp:
            output = Path(temp) / "evidence"
            run = subprocess.run([sys.executable, "-O", "-m", "tools.verify_unreal_preflight",
                                  "--output", str(output)], cwd=ROOT, capture_output=True,
                                 text=True, timeout=30)
            self.assertNotEqual(run.returncode, 0)
            self.assertIn("UNREAL_EVIDENCE_ASSERTIONS_REQUIRED", run.stderr)
            self.assertFalse(output.exists())


if __name__ == "__main__":
    unittest.main()
