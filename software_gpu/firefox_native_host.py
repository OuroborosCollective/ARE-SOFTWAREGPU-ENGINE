"""Bounded Firefox native-messaging transport for the existing ARE CPU rasterizer.

Run only through the explicitly built, source-pinned launcher. The browser sends
geometry, never paths, Python, shader source or shell commands. Each admitted job
runs in a supervised process. This is a cooperating application's CPU rendering
device, not an operating-system GPU, Vulkan ICD or WebGPU adapter.
"""
from __future__ import annotations

import base64
import hashlib
import importlib.abc
import importlib.util
import json
import math
import os
from pathlib import Path, PurePosixPath
import signal
import stat
import struct
import subprocess
import sys
import types

SCHEMA = "are.firefox-native-device.v1"
BUILD_SCHEMA = "are.firefox-native-device-build.v1"
HOST_NAME = "space.arelogic.softwaregpu"
EXTENSION_ID = "are-softwaregpu-diagnostics@arelogic.space"
MAX_REQUEST = 512 * 1024
MAX_RESPONSE = 1024 * 1024 - 1
MAX_VERTICES = 4096
MAX_TRIANGLES = 8192
MAX_OUTER_WORK = 128 * 1024 * 1024
MAX_CANDIDATES = 16 * 1024 * 1024
WORKER_TIMEOUT = 12
END_OF_STREAM = object()
PROJECT_SOURCES = (
    "software_gpu/firefox_native_host.py",
    "software_gpu/drivers/__init__.py",
    "software_gpu/drivers/native_bridge.py",
    "software_gpu/graphics/__init__.py",
    "software_gpu/graphics/batch_shader.py",
    "software_gpu/graphics/geometry.py",
    "software_gpu/graphics/native_raster.py",
    "software_gpu/graphics/shader.py",
    "software_gpu/research/__init__.py",
    "software_gpu/research/native_symbolic.py",
    "software_gpu/research/symbolic_wave.py",
    "native/raster/core.hpp",
    "native/raster/driver_adapter.hpp",
    "native/raster/driver_adapter.cpp",
    "native/symbolic/core.hpp",
    "tools/build_firefox_native_host.py",
)


class HostError(ValueError):
    def __init__(self, code, message):
        super().__init__(message)
        self.code = code


def fail(code, message):
    raise HostError(code, message)


def sha256(data):
    return hashlib.sha256(data).hexdigest()


def _pairs(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            fail("JSON_DUPLICATE_KEY", "Duplicate JSON object key.")
        result[key] = value
    return result


def _finite_float(value):
    result = float(value)
    if not math.isfinite(result):
        fail("JSON_NONFINITE", "JSON numbers must be finite.")
    return result


def _json_constant(_value):
    fail("JSON_NONFINITE", "JSON constants must be finite numbers.")


def _bounded_integer(value):
    if len(value.lstrip("-")) > 16:
        fail("JSON_INTEGER_RANGE", "JSON integer exceeds the safe numeric budget.")
    return int(value)


def strict_json(data):
    try:
        if type(data) is bytes:
            data = data.decode("utf-8", errors="strict")
        return json.loads(data, object_pairs_hook=_pairs,
                          parse_float=_finite_float, parse_int=_bounded_integer,
                          parse_constant=_json_constant)
    except HostError:
        raise
    except (ValueError, UnicodeError, RecursionError, TypeError):
        fail("JSON_INVALID", "Invalid bounded UTF-8 JSON.")


def json_bytes(value):
    return json.dumps(value, separators=(",", ":"), ensure_ascii=True,
                      allow_nan=False).encode("utf-8")


def _keys(value, required, optional=()):
    if (type(value) is not dict or not set(required) <= set(value)
            or set(value) - set(required) - set(optional)):
        fail("REQUEST_FIELDS", "Unexpected or missing object fields.")


def _integer(value, low, high, code="REQUEST_NUMBER"):
    if type(value) is not int or not low <= value <= high:
        fail(code, "Integer is outside the supported range.")


def _number(value, low, high):
    if (type(value) not in (int, float) or not math.isfinite(value)
            or not low <= value <= high):
        fail("REQUEST_NUMBER", "Finite number is outside the supported range.")


def validate_request(value):
    """Admission uses only the standard library, before loading native code."""
    if type(value) is not dict:
        fail("REQUEST_FIELDS", "Request must be an object.")
    command = value.get("command")
    if command not in ("describe", "render"):
        fail("REQUEST_COMMAND", "Command must be describe or render.")
    _keys(value, ("schema", "id", "command", "payload") if command == "render"
          else ("schema", "id", "command"))
    if value["schema"] != SCHEMA:
        fail("REQUEST_SCHEMA", "Unsupported protocol schema.")
    _integer(value["id"], 1, 2**31 - 1)
    if command == "describe":
        return None
    payload = value["payload"]
    if type(payload) is not str:
        fail("REQUEST_PAYLOAD", "Payload must be an exact JSON string.")
    try:
        payload_bytes = payload.encode("utf-8")
    except UnicodeError:
        fail("REQUEST_PAYLOAD", "Payload contains invalid Unicode.")
    if not 1 <= len(payload_bytes) <= MAX_REQUEST:
        fail("REQUEST_SIZE", "Payload exceeds the request budget.")
    job = strict_json(payload)
    _keys(job, ("width", "height", "mesh", "camera", "frame"))
    _integer(job["width"], 1, 256)
    _integer(job["height"], 1, 256)
    _integer(job["frame"], 0, 2**53 - 1)
    camera = job["camera"]
    _keys(camera, ("yaw", "pitch", "distance"))
    _number(camera["yaw"], -math.tau, math.tau)
    _number(camera["pitch"], -1.55, 1.55)
    _number(camera["distance"], 0.25, 100)
    mesh = job["mesh"]
    _keys(mesh, ("positions", "triangles"), ("colors",))
    positions, triangles = mesh["positions"], mesh["triangles"]
    if type(positions) is not list or not 3 <= len(positions) <= MAX_VERTICES:
        fail("VERTEX_BUDGET", "Mesh must contain 3 to 4096 vertices.")
    if type(triangles) is not list or not 1 <= len(triangles) <= MAX_TRIANGLES:
        fail("TRIANGLE_BUDGET", "Mesh must contain 1 to 8192 triangles.")
    for row in positions:
        if type(row) is not list or len(row) != 3:
            fail("VERTEX_FORMAT", "Each position must be an XYZ triple.")
        for value in row:
            _number(value, -10, 10)
    for row in triangles:
        if type(row) is not list or len(row) != 3:
            fail("TRIANGLE_FORMAT", "Each triangle must contain three indices.")
        for value in row:
            _integer(value, 0, len(positions) - 1, "TRIANGLE_INDEX")
    if "colors" in mesh:
        colors = mesh["colors"]
        if type(colors) is not list or len(colors) != len(positions):
            fail("COLOR_FORMAT", "Colors must match the vertex count.")
        for row in colors:
            if type(row) is not list or len(row) != 3:
                fail("COLOR_FORMAT", "Each color must be an RGB triple.")
            for value in row:
                _number(value, 0, 1)
    if job["width"] * job["height"] * len(triangles) > MAX_OUTER_WORK:
        fail("WORK_BUDGET", "Mesh and frame exceed the preparation work budget.")
    return job


def read_exact(stream, count, *, clean_eof=False):
    chunks = bytearray()
    while len(chunks) < count:
        part = stream.read(count - len(chunks))
        if not part:
            if clean_eof and not chunks:
                return None
            fail("FRAME_TRUNCATED", "Native message ended before its declared length.")
        chunks.extend(part)
    return bytes(chunks)


def read_message(stream, maximum=MAX_REQUEST):
    header = read_exact(stream, 4, clean_eof=True)
    if header is None:
        return END_OF_STREAM
    count = struct.unpack("=I", header)[0]
    if not 1 <= count <= maximum:
        fail("FRAME_SIZE", "Native message size is outside the accepted range.")
    return strict_json(read_exact(stream, count))


def write_message(stream, value):
    payload = json_bytes(value)
    if len(payload) > MAX_RESPONSE:
        fail("RESPONSE_SIZE", "Native response exceeds the transport budget.")
    stream.write(struct.pack("=I", len(payload)))
    stream.write(payload)
    stream.flush()


def error_response(request_id, error):
    return {"schema": SCHEMA, "id": request_id, "ok": False,
            "error": {"code": error.code, "message": str(error)}}


def regular_bytes(path, maximum=64 * 1024 * 1024):
    fd = os.open(path, os.O_RDONLY | os.O_NONBLOCK | os.O_NOFOLLOW)
    with os.fdopen(fd, "rb") as source:
        info = os.fstat(source.fileno())
        if not stat.S_ISREG(info.st_mode) or not 0 <= info.st_size <= maximum:
            fail("INSTALL_INTEGRITY", "Installed artifact has invalid size or type.")
        result = source.read(maximum + 1)
    if len(result) > maximum:
        fail("INSTALL_INTEGRITY", "Installed artifact exceeds its size budget.")
    return result


def safe_relative(name):
    path = PurePosixPath(name)
    if (not name or path.is_absolute() or ".." in path.parts or "\\" in name
            or str(path) != name):
        fail("INSTALL_INTEGRITY", "Invalid installed relative path.")
    return path


def verify_install(root, expected_receipt_sha256):
    raw = regular_bytes(root / "build-receipt.json", 1024 * 1024)
    if sha256(raw) != expected_receipt_sha256:
        fail("INSTALL_INTEGRITY", "Build receipt differs from the launcher's pinned digest.")
    receipt = strict_json(raw)
    if receipt.get("schema") != BUILD_SCHEMA or type(receipt.get("source_dirty")) is not bool:
        fail("INSTALL_INTEGRITY", "Invalid build identity.")
    if set(receipt.get("source_files_sha256", {})) != set(PROJECT_SOURCES):
        fail("INSTALL_INTEGRITY", "Installed project source set differs from the contract.")
    sources = {}
    for name, digest in receipt["source_files_sha256"].items():
        data = regular_bytes(root / "snapshot" / safe_relative(name))
        if sha256(data) != digest:
            fail("INSTALL_INTEGRITY", "Installed project source digest differs.")
        sources[name] = data
    expected_deps = receipt["dependency_files_sha256"]
    dependency_table = json.dumps(expected_deps, sort_keys=True,
                                  separators=(",", ":")).encode("utf-8")
    if sha256(dependency_table) != receipt["dependencies_sha256"]:
        fail("INSTALL_INTEGRITY", "Installed dependency table identity differs.")
    if any(p.is_symlink() for p in (root / "deps").rglob("*")):
        fail("INSTALL_INTEGRITY", "Installed dependencies must not contain symlinks.")
    actual_deps = {p.relative_to(root / "deps").as_posix()
                   for p in (root / "deps").rglob("*") if not p.is_dir()}
    if actual_deps != set(expected_deps):
        fail("INSTALL_INTEGRITY", "Installed dependency file set differs.")
    for name, digest in expected_deps.items():
        if sha256(regular_bytes(root / "deps" / safe_relative(name))) != digest:
            fail("INSTALL_INTEGRITY", "Installed dependency digest differs.")
    if sha256(regular_bytes(root / "native/libare_driver.so")) != receipt["binary_sha256"]:
        fail("INSTALL_INTEGRITY", "Installed native binary digest differs.")
    if sha256(regular_bytes(Path(sys.executable))) != receipt["python_sha256"]:
        fail("INSTALL_INTEGRITY", "Python executable differs from the build environment.")
    return receipt, sources


class VerifiedProjectFinder(importlib.abc.MetaPathFinder, importlib.abc.Loader):
    """Import the already checked source bytes, without package-wide eager init."""
    def __init__(self, root, sources):
        self.root, self.modules = root, {}
        for path, data in sources.items():
            if path.startswith("software_gpu/") and path.endswith(".py"):
                name = path[:-3].replace("/", ".")
                package = name.endswith(".__init__")
                self.modules[name[:-9] if package else name] = (path, data, package)

    def find_spec(self, fullname, path=None, target=None):
        if fullname in self.modules:
            return importlib.util.spec_from_loader(fullname, self,
                                                  is_package=self.modules[fullname][2])
        if fullname.startswith("software_gpu."):
            raise ImportError("PROJECT_IMPORT_NOT_PINNED:" + fullname)
        return None

    def create_module(self, spec):
        return None

    def exec_module(self, module):
        path, data, package = self.modules[module.__name__]
        module.__file__ = str(self.root / path)
        if package:
            module.__path__ = [str((self.root / path).parent)]
        exec(compile(data, module.__file__, "exec"), module.__dict__)


def install_project_imports(root, sources):
    if "software_gpu" in sys.modules:
        fail("IMPORT_ENVIRONMENT", "Project runtime must start in an isolated interpreter.")
    package = types.ModuleType("software_gpu")
    package.__path__ = [str(root / "software_gpu")]
    package.__package__ = "software_gpu"
    sys.modules["software_gpu"] = package
    sys.meta_path.insert(0, VerifiedProjectFinder(root, sources))


def _identity(receipt, receipt_digest):
    return {"source_sha": receipt["source_sha"], "source_dirty": receipt["source_dirty"],
            "source_files_sha256": receipt["source_files_sha256"],
            "binary_sha256": receipt["binary_sha256"],
            "build_receipt_sha256": receipt_digest,
            "dependencies_sha256": receipt["dependencies_sha256"],
            "python_version": receipt["python_version"],
            "numpy_version": receipt["numpy_version"]}


def _device(bridge, receipt, receipt_digest):
    caps = bridge.capabilities
    return {"kind": "cpu-software", "backend": "are-native-cpp",
            "profile": "mesh-vertex-color", "native_profile": "packed-vertex-color",
            "abi_version": caps.abi_version,
            "supports_vulkan_icd": False, "supports_webgpu_adapter": False,
            "supports_os_gpu_adapter": False, "supports_spirv": False,
            "supports_textures": False, "supports_pbr": False,
            "python_preparation": True, "native_fragment_rasterization": True,
            "limits": {"max_width": 256, "max_height": 256,
                       "max_vertices": MAX_VERTICES, "max_triangles": MAX_TRIANGLES,
                       "max_candidate_samples": MAX_CANDIDATES,
                       "max_request_bytes": MAX_REQUEST,
                       "worker_timeout_seconds": WORKER_TIMEOUT},
            "native_capabilities": {key: int(getattr(caps, key)) for key, _ in caps._fields_},
            **_identity(receipt, receipt_digest)}


def _prepare(job):
    import numpy as np
    from software_gpu.graphics.shader import Matrix4, Vertex
    from software_gpu.graphics.batch_shader import VertexColorShader
    from software_gpu.graphics.geometry import prepare_triangles
    from software_gpu.graphics.native_raster import pack_triangles

    mesh, camera = job["mesh"], job["camera"]
    positions = np.asarray(mesh["positions"], dtype=np.float32)
    indices = np.asarray(mesh["triangles"], dtype=np.int32)
    # Area-weighted, deterministic smooth normals and fixed diffuse lighting.
    normals = np.zeros_like(positions)
    for a, b, c in indices:
        normal = np.cross(positions[b] - positions[a], positions[c] - positions[a])
        normals[a] += normal
        normals[b] += normal
        normals[c] += normal
    lengths = np.linalg.norm(normals, axis=1)
    valid = lengths > np.float32(1e-12)
    normals[valid] /= lengths[valid, None]
    light = np.asarray([0.35, 0.8, 0.6], dtype=np.float32)
    light /= np.linalg.norm(light)
    intensity = np.float32(0.25) + np.float32(0.75) * np.maximum(normals @ light, 0)
    colors = np.asarray(mesh.get("colors", [[0.38, 0.7, 1.0]] * len(positions)),
                        dtype=np.float32) * intensity[:, None]
    yaw, pitch, distance = camera["yaw"], camera["pitch"], camera["distance"]
    eye = np.asarray([math.cos(pitch) * math.sin(yaw), math.sin(pitch),
                      math.cos(pitch) * math.cos(yaw)], dtype=np.float32) * distance
    view = Matrix4.look_at(eye, np.zeros(3, dtype=np.float32),
                          np.asarray([0, 1, 0], dtype=np.float32))
    projection = Matrix4.perspective(math.pi / 4, job["width"] / job["height"], 0.05, 150)
    mvp = projection @ view
    vertices = [Vertex(mvp @ np.asarray([*p, 1], dtype=np.float32), color=color)
                for p, color in zip(positions, colors)]
    prepared = prepare_triangles(vertices, indices, VertexColorShader(),
                                 job["width"], job["height"])
    if len(prepared) > MAX_TRIANGLES * 8:
        fail("PREPARED_WORK_BUDGET", "Clipping exceeded its triangle budget.")
    candidates = 0
    for tri in prepared:
        x0 = max(0, math.floor(min(float(v[0]) for v in tri[:3])))
        x1 = min(job["width"] - 1, math.ceil(max(float(v[0]) for v in tri[:3])))
        y0 = max(0, math.floor(min(float(v[1]) for v in tri[:3])))
        y1 = min(job["height"] - 1, math.ceil(max(float(v[1]) for v in tri[:3])))
        candidates += max(0, x1 - x0 + 1) * max(0, y1 - y0 + 1)
        if candidates > MAX_CANDIDATES:
            fail("PREPARED_WORK_BUDGET", "Clipped triangles exceed the native sample budget.")
    packed = pack_triangles(prepared)
    width, height = job["width"], job["height"]
    rgba = np.empty((height, width, 4), dtype=np.uint8)
    rgba[:] = [20, 25, 35, 255]
    framebuffer = types.SimpleNamespace(width=width, height=height, color_buffer=rgba,
                                        depth_buffer=np.full((height, width), 1.0, dtype=np.float32))
    return framebuffer, packed, candidates


def execute_request(root, receipt, sources, receipt_digest, request, job):
    sys.path.insert(0, str(root / "deps"))
    install_project_imports(root / "snapshot", sources)
    import numpy as np
    if np.__version__ != receipt["numpy_version"]:
        fail("INSTALL_INTEGRITY", "NumPy version differs from the pinned build.")
    from software_gpu.drivers.native_bridge import AREDriverBridge
    prepared = _prepare(job) if job is not None else None
    # No ctypes library load happens until all shape and work admission passed.
    bridge = AREDriverBridge(root / "native/libare_driver.so", receipt["binary_sha256"])
    response = {"schema": SCHEMA, "id": request["id"], "ok": True,
                "device": _device(bridge, receipt, receipt_digest)}
    if prepared is None:
        response["receipt"] = {"schema": "are.firefox-native-description.v1",
                               **_identity(receipt, receipt_digest), "native_draw_calls": 0}
        return response
    framebuffer, packed, admitted_candidates = prepared
    draw = bridge.draw_packed(framebuffer, packed)
    if draw["candidate_samples"] != admitted_candidates:
        fail("NATIVE_COUNTER_CONTRACT", "Native candidate count differs from admitted geometry.")
    rgba = framebuffer.color_buffer.tobytes(order="C")
    response["frame"] = {"width": job["width"], "height": job["height"],
                         "rgba_base64": base64.b64encode(rgba).decode("ascii"),
                         "rgba_sha256": draw["rgba_sha256"],
                         "depth_sha256": draw["depth_sha256"],
                         "request_sha256": sha256(request["payload"].encode("utf-8")),
                         "frame_index": job["frame"]}
    response["receipt"] = {"schema": "are.firefox-native-render.v1",
                           **_identity(receipt, receipt_digest), **draw,
                           "native_draw_calls": 1, "workers": 1,
                           "input_vertices": len(job["mesh"]["positions"]),
                           "input_triangles": len(job["mesh"]["triangles"]),
                           "prepared_triangles": len(packed),
                           "python_preparation": True, "python_fragment_calls": 0,
                           "lighting": "area-weighted-vertex-normal-lambert-v1",
                           "frame_is_metadata_only": True,
                           "rgba_bytes": len(rgba), "depth_encoding": "native-endian-float32"}
    return response


def _worker_limits():
    import resource
    resource.setrlimit(resource.RLIMIT_CPU, (8, 8))
    resource.setrlimit(resource.RLIMIT_AS, (1024**3, 1024**3))
    # The unchanged secure native loader writes a sealed memfd before dlopen.
    resource.setrlimit(resource.RLIMIT_FSIZE, (64 * 1024**2, 64 * 1024**2))
    resource.setrlimit(resource.RLIMIT_NOFILE, (64, 64))


def worker(root, expected_receipt):
    _worker_limits()
    request_id = None
    try:
        request = read_message(sys.stdin.buffer)
        job = validate_request(request)
        request_id = request["id"]
        receipt, sources = verify_install(root, expected_receipt)
        def restrict(event, args):
            if event.startswith("socket.") or event in ("subprocess.Popen", "os.system", "os.exec"):
                raise PermissionError("NATIVE_WORKER_NETWORK_OR_PROCESS_FORBIDDEN")
        sys.addaudithook(restrict)
        response = execute_request(root, receipt, sources, expected_receipt, request, job)
    except HostError as error:
        response = error_response(request_id, error)
    except Exception as error:
        print("ARE native worker failed: " + type(error).__name__, file=sys.stderr)
        response = error_response(request_id, HostError("NATIVE_EXECUTION_FAILED",
                                                       "Pinned native rendering did not complete."))
    write_message(sys.stdout.buffer, response)
    return 0


def run_worker(root, request):
    environment = {"PATH": os.defpath, "LANG": "C.UTF-8", "OPENBLAS_NUM_THREADS": "1",
                   "OMP_NUM_THREADS": "1", "MKL_NUM_THREADS": "1"}
    payload = json_bytes(request)
    process = subprocess.Popen([str(root / "run-host"), "--worker"],
                               stdin=subprocess.PIPE, stdout=subprocess.PIPE,
                               stderr=subprocess.PIPE, env=environment, cwd=root)
    def terminate(_signal, _frame):
        process.kill()
        process.wait()
        raise SystemExit(1)
    previous = signal.signal(signal.SIGTERM, terminate)
    try:
        try:
            stdout, stderr = process.communicate(struct.pack("=I", len(payload)) + payload,
                                                 timeout=WORKER_TIMEOUT)
        except subprocess.TimeoutExpired:
            process.kill()
            process.communicate()
            fail("NATIVE_TIMEOUT", "Native rendering exceeded its wall-time budget.")
    finally:
        signal.signal(signal.SIGTERM, previous)
    if stderr:
        print(stderr[:4096].decode("utf-8", errors="replace").rstrip(), file=sys.stderr)
    if process.returncode or len(stdout) > MAX_RESPONSE + 4:
        fail("NATIVE_WORKER_FAILED", "Native worker failed or exceeded its response budget.")
    import io
    stream = io.BytesIO(stdout)
    result = read_message(stream, MAX_RESPONSE)
    if stream.read(1) or type(result) is not dict or result.get("id") != request["id"]:
        fail("NATIVE_WORKER_PROTOCOL", "Native worker returned an invalid response.")
    return result


def main(root, expected_receipt, argv):
    root = Path(root).resolve()
    if sys.platform != "linux":
        print("ARE native host currently supports verified Linux builds only.", file=sys.stderr)
        return 2
    if argv == ["--worker"]:
        return worker(root, expected_receipt)
    # Firefox supplies its native application manifest path, then extension ID.
    allowed = False
    if len(argv) == 2 and argv[1] == EXTENSION_ID:
        try:
            actual_manifest = strict_json(regular_bytes(Path(argv[0]).resolve(), 16384))
            staged_manifest = strict_json(regular_bytes(root / (HOST_NAME + ".json"), 16384))
            allowed = (type(actual_manifest) is dict and type(staged_manifest) is dict
                       and actual_manifest == staged_manifest
                       and actual_manifest.get("allowed_extensions") == [EXTENSION_ID]
                       and actual_manifest.get("name") == HOST_NAME
                       and actual_manifest.get("path") == str(root / "run-host")
                       and actual_manifest.get("type") == "stdio")
        except (HostError, OSError):
            allowed = False
    if not allowed:
        write_message(sys.stdout.buffer, error_response(None, HostError(
            "CALLER_ID", "Canonical Firefox add-on identity and manifest path are required.")))
        return 2
    invalid = 0
    while True:
        request_id = None
        try:
            request = read_message(sys.stdin.buffer)
            if request is END_OF_STREAM:
                return 0
            if type(request) is dict and type(request.get("id")) is int and 1 <= request["id"] < 2**31:
                request_id = request["id"]
            validate_request(request)
        except HostError as error:
            response = error_response(request_id, error)
            invalid += 1
            write_message(sys.stdout.buffer, response)
            if invalid >= 8 or error.code in ("FRAME_SIZE", "FRAME_TRUNCATED"):
                return 1
            continue
        # A failed admitted worker is not malformed browser input. Its own
        # timeout/kill/reap and resource limits remain enforced by run_worker.
        try:
            response = run_worker(root, request)
        except HostError as error:
            response = error_response(request_id, error)
        write_message(sys.stdout.buffer, response)

