"""Real native-process integration tests; no replacement rasterizer or driver.

Run directly so the broad software_gpu package initializer is outside this
deliberately minimal native-messaging runtime.
"""
import base64
import copy
import hashlib
import importlib.util
import io
import json
import os
from pathlib import Path
import select
import shlex
import shutil
import signal
import struct
import subprocess
import sys
import tempfile
import time
import unittest

ROOT = Path(__file__).resolve().parents[2]
SPEC = importlib.util.spec_from_file_location("are_host_test_contract", ROOT / "software_gpu/firefox_native_host.py")
HOST = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(HOST)


def cube_job():
    return {"width": 96, "height": 96,
            "mesh": {"positions": [[-0.8, -0.8, -0.8], [0.8, -0.8, -0.8],
                                     [0.8, 0.8, -0.8], [-0.8, 0.8, -0.8],
                                     [-0.8, -0.8, 0.8], [0.8, -0.8, 0.8],
                                     [0.8, 0.8, 0.8], [-0.8, 0.8, 0.8]],
                     "triangles": [[0, 2, 1], [0, 3, 2], [4, 5, 6], [4, 6, 7],
                                   [0, 4, 7], [0, 7, 3], [1, 2, 6], [1, 6, 5],
                                   [3, 7, 6], [3, 6, 2], [0, 1, 5], [0, 5, 4]]},
            "camera": {"yaw": 0.6, "pitch": 0.3, "distance": 4}, "frame": 0}


def request(job=None, request_id=1):
    value = {"schema": HOST.SCHEMA, "id": request_id, "command": "describe" if job is None else "render"}
    if job is not None:
        value["payload"] = json.dumps(job, separators=(",", ":"), allow_nan=False)
    return value


def framed(value):
    raw = value if type(value) is bytes else HOST.json_bytes(value)
    return struct.pack("=I", len(raw)) + raw


class RealNativeHostTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        if sys.platform != "linux":
            raise unittest.SkipTest("Verified Linux native host is the implemented platform.")
        cls.temp = tempfile.TemporaryDirectory(prefix="are-native-host-tests-")
        cls.bundle = Path(cls.temp.name) / "build"
        completed = subprocess.run([sys.executable, str(ROOT / "tools/build_firefox_native_host.py"),
                                    "--output-dir", str(cls.bundle)], cwd=ROOT,
                                   capture_output=True, text=True, timeout=150)
        if completed.returncode:
            raise RuntimeError(completed.stderr)
        cls.build_result = json.loads(completed.stdout)

    @classmethod
    def tearDownClass(cls):
        cls.temp.cleanup()

    def command(self, bundle=None, manifest=None, addon_id=None):
        bundle = bundle or self.bundle
        return [str(bundle / "run-host"), str(manifest or bundle / (HOST.HOST_NAME + ".json")),
                HOST.EXTENSION_ID if addon_id is None else addon_id]

    def transact(self, values, bundle=None, raw=None, **options):
        completed = subprocess.run(self.command(bundle, **options),
                                   input=raw if raw is not None else b"".join(framed(v) for v in values),
                                   stdout=subprocess.PIPE, stderr=subprocess.PIPE, timeout=40)
        stream, replies = io.BytesIO(completed.stdout), []
        while True:
            result = HOST.read_message(stream, HOST.MAX_RESPONSE)
            if result is HOST.END_OF_STREAM:
                break
            replies.append(result)
        return completed, replies

    def assert_rejection(self, value, code):
        completed, replies = self.transact([value])
        self.assertEqual(len(replies), 1, completed.stderr)
        self.assertFalse(replies[0]["ok"])
        self.assertEqual(replies[0]["error"]["code"], code)
        self.assertNotIn("frame", replies[0])
        return completed, replies[0]

    def negative_copy(self, name):
        """Independent local fixture, preserving the original real build."""
        target = Path(self.temp.name) / name
        shutil.copytree(self.bundle, target)
        python = json.loads((target / "build-receipt.json").read_text())["python_executable"]
        (target / "run-host").write_text("#!/bin/sh\nexec " + shlex.quote(python)
                                          + " -I -S -B " + shlex.quote(str(target / "bootstrap.py"))
                                          + ' "$@"\n')
        manifest_path = target / (HOST.HOST_NAME + ".json")
        manifest = json.loads(manifest_path.read_text())
        manifest["path"] = str(target / "run-host")
        manifest_path.write_text(json.dumps(manifest))
        return target

    def test_real_native_description_and_staged_registration_copy(self):
        copied = Path(self.temp.name) / "registered-manifest.json"
        copied.write_bytes((self.bundle / (HOST.HOST_NAME + ".json")).read_bytes())
        completed, replies = self.transact([request()], manifest=copied)
        self.assertEqual(completed.returncode, 0, completed.stderr)
        reply = replies[0]
        self.assertTrue(reply["ok"], reply)
        self.assertEqual(reply["device"]["kind"], "cpu-software")
        self.assertEqual(reply["device"]["backend"], "are-native-cpp")
        self.assertEqual(reply["device"]["native_capabilities"]["abi_version"], 1)
        self.assertFalse(reply["device"]["supports_vulkan_icd"])
        self.assertFalse(reply["device"]["supports_webgpu_adapter"])
        self.assertEqual(reply["receipt"]["native_draw_calls"], 0)
        self.assertEqual(reply["device"]["binary_sha256"], self.build_result["binary_sha256"])

    def test_actual_cube_changes_with_camera_and_replays_exactly(self):
        first = cube_job()
        moved = copy.deepcopy(first)
        moved["camera"]["yaw"] = -0.7
        replay_with_new_frame = copy.deepcopy(first)
        replay_with_new_frame["frame"] = 19
        values = [request(), request(first, 2), request(moved, 3), request(first, 4),
                  request(replay_with_new_frame, 5)]
        completed, replies = self.transact(values)
        self.assertEqual(completed.returncode, 0, completed.stderr)
        self.assertTrue(all(v["ok"] for v in replies), replies)
        frame_a, frame_b, replay, metadata_only = [v["frame"] for v in replies[1:]]
        self.assertNotEqual(frame_a["rgba_sha256"], frame_b["rgba_sha256"])
        self.assertNotEqual(frame_a["depth_sha256"], frame_b["depth_sha256"])
        for key in ("rgba_sha256", "rgba_base64", "depth_sha256", "request_sha256"):
            self.assertEqual(frame_a[key], replay[key])
        self.assertEqual(frame_a["rgba_sha256"], metadata_only["rgba_sha256"])
        self.assertEqual(frame_a["depth_sha256"], metadata_only["depth_sha256"])
        self.assertNotEqual(frame_a["request_sha256"], metadata_only["request_sha256"])
        raw = base64.b64decode(frame_a["rgba_base64"], validate=True)
        self.assertEqual(len(raw), 96 * 96 * 4)
        self.assertEqual(hashlib.sha256(raw).hexdigest(), frame_a["rgba_sha256"])
        self.assertEqual(set(raw[3::4]), {255})
        self.assertGreater(len(set(raw[0::4])), 10)
        self.assertEqual(frame_a["request_sha256"], hashlib.sha256(values[1]["payload"].encode()).hexdigest())
        for reply in replies[1:]:
            receipt = reply["receipt"]
            self.assertEqual(receipt["schema"], "are.firefox-native-render.v1")
            self.assertEqual(receipt["protocol"], "are.driver-adapter-render.v1")
            self.assertEqual(receipt["native_draw_calls"], 1)
            self.assertGreater(receipt["shaded_samples"], 0)
            self.assertGreaterEqual(receipt["candidate_samples"], receipt["covered_samples"])
            self.assertGreaterEqual(receipt["covered_samples"], receipt["shaded_samples"])
            self.assertEqual(receipt["python_fragment_calls"], 0)
            for key in ("source_sha", "source_dirty", "source_files_sha256", "binary_sha256",
                        "build_receipt_sha256", "dependencies_sha256"):
                self.assertEqual(receipt[key], replies[0]["device"][key])

    def test_fragmented_header_and_payload_real_pipe(self):
        data = framed(request(cube_job()))
        process = subprocess.Popen(self.command(), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                   stderr=subprocess.PIPE)
        try:
            for start in range(0, len(data), 3):
                process.stdin.write(data[start:start + 3])
                process.stdin.flush()
            process.stdin.close()
            process.stdin = None
            stdout, stderr = process.communicate(timeout=20)
        finally:
            if process.poll() is None:
                process.kill()
                process.wait()
        reply = HOST.read_message(io.BytesIO(stdout), HOST.MAX_RESPONSE)
        self.assertEqual(process.returncode, 0, stderr)
        self.assertTrue(reply["ok"], reply)
        self.assertGreater(reply["receipt"]["shaded_samples"], 0)

    def test_framed_null_is_rejected_without_dropping_the_next_request(self):
        completed, replies = self.transact([None, request(request_id=2)])
        self.assertEqual(completed.returncode, 0, completed.stderr)
        self.assertEqual(len(replies), 2)
        self.assertEqual(replies[0]["error"]["code"], "REQUEST_FIELDS")
        self.assertIsNone(replies[0]["id"])
        self.assertTrue(replies[1]["ok"], replies[1])
        self.assertEqual(replies[1]["id"], 2)
        self.assertEqual(replies[1]["device"]["kind"], "cpu-software")

    def test_real_worker_failures_preserve_port_and_next_native_render(self):
        """OS fault injection only; real host, timeout, workers and CPU draws.

        The first worker is stopped until the unchanged production wall timeout
        kills/reaps it. Seven later workers receive SIGKILL. Successful real
        cube renders between failures must not require reconnecting the port.
        """
        process = subprocess.Popen(self.command(), stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                                   stderr=subprocess.PIPE, bufsize=0)

        def worker_pids():
            # PPid is also available on procfs mounts that omit task/children.
            result = []
            for entry in Path("/proc").iterdir():
                if not entry.name.isdigit():
                    continue
                try:
                    status = (entry / "status").read_text()
                except (FileNotFoundError, ProcessLookupError, PermissionError):
                    continue
                if f"PPid:\t{process.pid}\n" in status:
                    result.append(int(entry.name))
            return result

        def send(value):
            try:
                process.stdin.write(framed(value))
                process.stdin.flush()
            except BrokenPipeError:
                self.fail("Valid worker failures closed the native messaging port.")

        def receive():
            ready, _, _ = select.select([process.stdout], [], [], HOST.WORKER_TIMEOUT + 8)
            self.assertTrue(ready, "Native host did not produce a bounded response.")
            response = HOST.read_message(process.stdout, HOST.MAX_RESPONSE)
            self.assertIsInstance(response, dict, "Native host closed the port unexpectedly.")
            return response

        try:
            previous_rgba = None
            for index in range(8):
                send(request(cube_job(), index * 2 + 1))
                deadline = time.monotonic() + 5
                child = None
                while time.monotonic() < deadline:
                    pids = worker_pids()
                    if pids:
                        self.assertEqual(len(pids), 1)
                        child = int(pids[0])
                        break
                    self.assertIsNone(process.poll(), "Native host exited before launching its worker.")
                    time.sleep(0.002)
                self.assertIsNotNone(child, "No real worker was started for the admitted request.")
                os.kill(child, signal.SIGSTOP if index == 0 else signal.SIGKILL)
                failure = receive()
                self.assertEqual(failure["id"], index * 2 + 1)
                self.assertFalse(failure["ok"])
                self.assertEqual(failure["error"]["code"],
                                 "NATIVE_TIMEOUT" if index == 0 else "NATIVE_WORKER_FAILED")
                self.assertFalse(Path(f"/proc/{child}").exists(), "Worker was not reaped.")
                send(request(cube_job(), index * 2 + 2))
                recovered = receive()
                self.assertTrue(recovered["ok"], recovered)
                self.assertEqual(recovered["id"], index * 2 + 2)
                self.assertGreater(recovered["receipt"]["shaded_samples"], 0)
                rgba = recovered["frame"]["rgba_sha256"]
                if previous_rgba is not None:
                    self.assertEqual(rgba, previous_rgba)
                previous_rgba = rgba
            process.stdin.close()
            process.stdin = None
            stdout, stderr = process.communicate(timeout=5)
            self.assertEqual(process.returncode, 0, stderr)
            self.assertEqual(stdout, b"")
        finally:
            if process.poll() is None:
                # The host's production SIGTERM handler also reaps an active
                # worker, including a stopped one, if a test assertion fails.
                process.terminate()
                process.communicate(timeout=5)
            for stream in (process.stdin, process.stdout, process.stderr):
                if stream is not None:
                    stream.close()

    def test_unknown_fields_and_boolean_numbers_rejected(self):
        for change in (lambda j: j.update(path="/tmp/anything"),
                       lambda j: j["camera"].update(script="pass"),
                       lambda j: j["mesh"].update(url="https://example.invalid/mesh")):
            job = cube_job()
            change(job)
            self.assert_rejection(request(job), "REQUEST_FIELDS")
        job = cube_job()
        job["mesh"]["triangles"][0][0] = True
        self.assert_rejection(request(job), "TRIANGLE_INDEX")
        job = cube_job()
        job["camera"]["yaw"] = True
        self.assert_rejection(request(job), "REQUEST_NUMBER")

    def test_invalid_indices_colors_dimensions_and_coordinates_rejected(self):
        cases = [("TRIANGLE_INDEX", lambda j: j["mesh"]["triangles"][0].__setitem__(0, 99)),
                 ("COLOR_FORMAT", lambda j: j["mesh"].update(colors=[[1, 0, 0]])),
                 ("REQUEST_NUMBER", lambda j: j.update(width=257)),
                 ("REQUEST_NUMBER", lambda j: j["mesh"]["positions"][0].__setitem__(0, 11))]
        for code, change in cases:
            job = cube_job()
            change(job)
            self.assert_rejection(request(job), code)

    def test_duplicate_keys_nonfinite_and_huge_integers_rejected(self):
        outer = HOST.json_bytes(request()).replace(b'"id":1', b'"id":1,"id":2')
        self.assert_rejection(outer, "JSON_DUPLICATE_KEY")
        for replacement, code in (("0.6,\"yaw\":0.7", "JSON_DUPLICATE_KEY"),
                                  ("NaN", "JSON_NONFINITE"), ("1e999", "JSON_NONFINITE"),
                                  ("1" + "0" * 400, "JSON_INTEGER_RANGE")):
            value = request(cube_job())
            value["payload"] = value["payload"].replace('"yaw":0.6', '"yaw":' + replacement)
            self.assert_rejection(value, code)

    def test_utf16_and_malformed_utf8_rejected(self):
        for raw in (json.dumps(request()).encode("utf-16"), b'{"x":"\xff"}'):
            self.assert_rejection(raw, "JSON_INVALID")

    def test_oversize_and_truncated_frames_close_boundedly(self):
        for data, code in ((struct.pack("=I", HOST.MAX_REQUEST + 1), "FRAME_SIZE"),
                           (b"\x02\x00", "FRAME_TRUNCATED"),
                           (struct.pack("=I", 100) + b"{}", "FRAME_TRUNCATED")):
            completed, replies = self.transact([], raw=data)
            self.assertEqual(completed.returncode, 1)
            self.assertEqual(replies[0]["error"]["code"], code)
        completed, replies = self.transact([{}] * 8)
        self.assertEqual(completed.returncode, 1)
        self.assertEqual(len(replies), 8)

    def test_canonical_caller_id_required(self):
        completed, replies = self.transact([request()], addon_id="other@example.invalid")
        self.assertEqual(completed.returncode, 2)
        self.assertEqual(replies[0]["error"]["code"], "CALLER_ID")

    def test_malformed_local_manifest_rejected_cleanly(self):
        target = self.negative_copy("bad-local-manifest")
        (target / (HOST.HOST_NAME + ".json")).write_text("[]")
        completed, replies = self.transact([request()], bundle=target)
        self.assertEqual(completed.returncode, 2)
        self.assertEqual(replies[0]["error"]["code"], "CALLER_ID")

    def test_builder_resolves_parent_symlink_before_scope_check(self):
        alias = Path(self.temp.name) / "checkout-alias"
        alias.symlink_to(ROOT, target_is_directory=True)
        proposed = alias / "native-host-staging-must-not-be-created"
        completed = subprocess.run([sys.executable, str(ROOT / "tools/build_firefox_native_host.py"),
                                    "--output-dir", str(proposed)], capture_output=True, timeout=20)
        self.assertNotEqual(completed.returncode, 0)
        self.assertIn(b"outside the source checkout", completed.stderr)
        self.assertFalse(proposed.exists())

    def test_work_budget_before_native_load(self):
        job = cube_job()
        job.update(width=256, height=256)
        job["mesh"]["triangles"] = [[0, 1, 2]] * 2049
        self.assert_rejection(request(job), "WORK_BUDGET")
        job["mesh"] = {"positions": [[-10, -10, 0], [10, -10, 0], [0, 10, 0]],
                       "triangles": [[0, 1, 2]] * 600}
        self.assert_rejection(request(job), "PREPARED_WORK_BUDGET")

    def test_binary_tampering_fails_and_bad_input_is_rejected_first(self):
        target = self.negative_copy("bad-binary")
        binary = target / "native/libare_driver.so"
        data = bytearray(binary.read_bytes())
        data[-1] ^= 1
        binary.write_bytes(data)
        invalid = request(cube_job())
        invalid["not_allowed"] = True
        completed, replies = self.transact([invalid, request(request_id=2)], bundle=target)
        self.assertEqual(completed.returncode, 0)
        self.assertEqual(replies[0]["error"]["code"], "REQUEST_FIELDS")
        self.assertEqual(replies[1]["error"]["code"], "INSTALL_INTEGRITY")
        self.assertTrue(all("frame" not in reply for reply in replies))

    def test_changed_project_source_and_dependency_rejected(self):
        for name, relative in (("bad-source", "snapshot/software_gpu/graphics/geometry.py"),
                               ("bad-numpy", "deps/numpy/version.py")):
            target = self.negative_copy(name)
            path = target / relative
            path.write_bytes(path.read_bytes() + b"\n# independent negative test fixture\n")
            completed, replies = self.transact([request(cube_job())], bundle=target)
            self.assertEqual(completed.returncode, 0)
            self.assertEqual(replies[0]["error"]["code"], "INSTALL_INTEGRITY")
            self.assertNotIn("frame", replies[0])

    def test_build_receipt_tampering_fails_before_host_code(self):
        target = self.negative_copy("bad-receipt")
        path = target / "build-receipt.json"
        path.write_bytes(path.read_bytes() + b" ")
        completed, replies = self.transact([request()], bundle=target)
        self.assertNotEqual(completed.returncode, 0)
        self.assertEqual(replies, [])
        self.assertIn(b"ARE_LAUNCHER_RECEIPT_HASH", completed.stderr)

    def test_dependency_symlink_directory_rejected(self):
        target = self.negative_copy("bad-dependency-link")
        (target / "deps/numpy/unpinned_directory").symlink_to(self.bundle / "deps/numpy", target_is_directory=True)
        completed, replies = self.transact([request()], bundle=target)
        self.assertEqual(completed.returncode, 0)
        self.assertEqual(replies[0]["error"]["code"], "INSTALL_INTEGRITY")


if __name__ == "__main__":
    unittest.main(verbosity=2)
