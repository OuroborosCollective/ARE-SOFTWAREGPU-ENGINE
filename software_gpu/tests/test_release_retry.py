"""Registry transport doubles are control-flow tests, not PyPI runtime evidence."""
from contextlib import redirect_stderr, redirect_stdout
import hashlib
import importlib.util
import io
import json
from pathlib import Path
import sys
import tempfile
import unittest
from unittest.mock import patch
from urllib.error import HTTPError

from tools import pypi_index_readback, release_gate

# Read the stdlib fixture module directly: importing software_gpu would load the
# renderer and NumPy before the dependency-free release admission checks run.
fixture_spec = importlib.util.spec_from_file_location(
    "release_archive_fixtures", Path(__file__).with_name("test_public_package_release.py"))
fixtures = importlib.util.module_from_spec(fixture_spec)
fixture_spec.loader.exec_module(fixtures)
make_wheel, make_sdist = fixtures.make_wheel, fixtures.make_sdist


class RegistryResponse(io.BytesIO):
    status = 200


class ReleaseRetryTests(unittest.TestCase):
    def execute(self, root, response):
        output = root / "github-output.txt"
        args = ["readback", "--version", "1.2.0", "--dist", str(root / "dist"),
                "--probe-existing", "--github-output", str(output)]
        transport = {"side_effect": response} if isinstance(response, Exception) else {"return_value": response}
        with patch.object(sys, "argv", args), patch.dict(sys.modules, {"release_gate": release_gate}), \
                patch.object(pypi_index_readback, "urlopen", **transport), \
                redirect_stderr(io.StringIO()), redirect_stdout(io.StringIO()):
            code = pypi_index_readback.main()
        return code, output.read_text() if output.exists() else None

    def make_dist(self, root):
        target = root / "dist"; target.mkdir()
        files = [make_wheel(target), make_sdist(target)]
        return {"info": {"name": pypi_index_readback.PROJECT, "version": "1.2.0"},
                "urls": [{"filename": path.name, "digests": {
                    "sha256": hashlib.sha256(path.read_bytes()).hexdigest()}} for path in files]}

    def test_http404_explicitly_allows_first_upload(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); self.make_dist(root)
            code, output = self.execute(root, HTTPError("https://pypi.org", 404, "missing", {}, None))
            self.assertEqual((0, "exists=false\n"), (code, output))

    def test_already_uploaded_identical_bytes_skip_duplicate_upload(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); data = self.make_dist(root)
            code, output = self.execute(root, RegistryResponse(json.dumps(data).encode()))
            self.assertEqual((0, "exists=true\n"), (code, output))

    def test_post_upload_readback_waits_for_pypi_to_serve_the_new_version(self):
        # Issue #394, v1.2.78: the upload returned 200, but the readback's ~40 s window ended while PyPI still
        # answered 404, so the job failed although 1.2.78 appeared on PyPI minutes later.
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); data = self.make_dist(root)
            answers = [HTTPError("https://pypi.org", 404, "missing", {}, None)] * 12
            answers.append(RegistryResponse(json.dumps(data).encode()))
            errors = io.StringIO()
            args = ["readback", "--version", "1.2.0", "--dist", str(root / "dist")]
            with patch.object(sys, "argv", args), patch.dict(sys.modules, {"release_gate": release_gate}), \
                    patch.object(pypi_index_readback, "urlopen", side_effect=answers), \
                    patch.object(pypi_index_readback.time, "sleep") as sleep, \
                    redirect_stderr(errors), redirect_stdout(io.StringIO()):
                code = pypi_index_readback.main()
            self.assertEqual(0, code, errors.getvalue())
            self.assertLessEqual(sum(call.args[0] for call in sleep.call_args_list), 600, "bounded wait")

    def test_a_readback_that_never_succeeds_names_the_http_status(self):
        with tempfile.TemporaryDirectory() as folder:
            root = Path(folder); self.make_dist(root)
            errors = io.StringIO()
            args = ["readback", "--version", "1.2.0", "--dist", str(root / "dist")]
            with patch.object(sys, "argv", args), patch.dict(sys.modules, {"release_gate": release_gate}), \
                    patch.object(pypi_index_readback, "urlopen",
                                 side_effect=HTTPError("https://pypi.org", 503, "busy", {}, None)), \
                    patch.object(pypi_index_readback.time, "sleep"), \
                    redirect_stderr(errors), redirect_stdout(io.StringIO()):
                code = pypi_index_readback.main()
            self.assertEqual(1, code)
            self.assertIn("HTTP 503", errors.getvalue())

    def test_unauthorized_transport_error_and_changed_bytes_never_authorize_upload(self):
        for mode in ("unauthorized", "network", "digest"):
            with self.subTest(mode=mode), tempfile.TemporaryDirectory() as folder:
                root = Path(folder); data = self.make_dist(root)
                if mode == "unauthorized":
                    response = HTTPError("https://pypi.org", 401, "unauthorized", {}, None)
                elif mode == "network":
                    response = TimeoutError("synthetic transport failure")
                else:
                    data["urls"][0]["digests"]["sha256"] = "0" * 64
                    response = RegistryResponse(json.dumps(data).encode())
                self.assertEqual((1, None), self.execute(root, response))


if __name__ == "__main__":
    unittest.main()
