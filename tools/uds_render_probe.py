"""Run an ARE framebuffer round trip on a real owner-bound filesystem Unix socket.

Run `python -m tools.uds_render_probe` from the checkout. The default runs the
public listener and starts a second Python process as its client. --connect
runs just that client against an existing ARE socket. A failed stage exits 1.
"""
import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import socket
import stat
import struct
import subprocess
import sys
import tempfile

import numpy as np

from software_gpu.mobile.android_server import AndroidIPCServer
from software_gpu.network.dispatcher import GPUCommandDispatcher
from software_gpu.network.protocol import HEADER_SIZE, MsgType, pack_message, unpack_header


def render_over_stream(peer):
    """Check the wire response, entire BMP and visible geometry in the client."""
    width, height = 32, 24
    clear = [11, 29, 47]
    params = {"width": width, "height": height, "clear_color": clear,
              "vertices": [{"pos": pos} for pos in ([-.8, -.7, 0], [.8, -.7, 0], [0, .8, 0])],
              "indices": [[0, 1, 2]]}
    request_id = 364
    peer.sendall(pack_message(MsgType.JSON_REQUEST, {"id": request_id, "method": "render_mesh", "params": params}))
    with peer.makefile("rb") as stream:
        kind, flags, size = unpack_header(stream.read(HEADER_SIZE))
        body = stream.read(size)
    if kind != MsgType.JSON_RESPONSE or flags or len(body) != size:
        raise ValueError("incomplete or unexpected response frame")
    decoded = json.loads(body)
    result = decoded["result"]
    if (decoded["id"], result["format"], result["width"], result["height"]) != (request_id, "bmp", width, height):
        raise ValueError("render response metadata mismatch")
    bmp = base64.b64decode(result["image_b64"], validate=True)
    local = GPUCommandDispatcher().handle_request("render_mesh", params)
    if bmp != base64.b64decode(local["image_b64"], validate=True):
        raise ValueError("wire BMP differs from independent local dispatch")
    if bmp[:2] != b"BM" or struct.unpack_from("<iiHH", bmp, 18) != (width, height, 1, 24):
        raise ValueError("expected 32x24 24-bit BMP")
    offset, = struct.unpack_from("<I", bmp, 10)
    # Rows at width 32 are already aligned; the file stores bottom-up BGR.
    pixels = np.frombuffer(bmp, dtype=np.uint8, offset=offset).reshape(height, width, 3)
    foreground = np.any(pixels != clear[::-1], axis=2)
    if foreground[0, 0] or not foreground[height//2, width//2]:
        raise ValueError("expected background corner and visible triangle center")
    return {"request_id": request_id, "width": width, "height": height,
            "foreground_pixels": int(foreground.sum()), "bmp_sha256": hashlib.sha256(bmp).hexdigest()}


def run_listener():
    with tempfile.TemporaryDirectory() as directory:
        path = Path(directory) / "are.sock"
        server = AndroidIPCServer(socket_path=str(path))
        server.start()
        try:
            if not server.startup_finished.wait(5):
                raise RuntimeError("listener startup timed out")
            if not server.ready.is_set():
                return {"status": "unavailable", "code": server.startup_error,
                        "operation": server.startup_operation, "errno": server.startup_errno}
            info = path.stat()
            if not stat.S_ISSOCK(info.st_mode) or stat.S_IMODE(info.st_mode) != 0o600 or info.st_uid != os.geteuid():
                raise RuntimeError("listener file metadata mismatch")
            child = subprocess.run([sys.executable, "-m", "tools.uds_render_probe", "--connect", str(path)],
                                   capture_output=True, text=True, timeout=30)
            if child.returncode:
                raise RuntimeError(f"render client exited {child.returncode}: {child.stderr[-1500:]}")
            report = json.loads(child.stdout)
            if report["status"] != "passed" or report["pid"] == os.getpid():
                raise RuntimeError("separate client did not verify the render")
        finally:
            server.stop()
            server.join(timeout=3)
        if server.is_alive() or server.ready.is_set() or os.path.lexists(path):
            raise RuntimeError("listener endpoint did not close cleanly")
        return {"status": "passed", "transport": "filesystem AF_UNIX",
                "separate_client": True, "socket_mode": "0600", "removed": True, "render": report["render"]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--connect", type=Path)
    parser.add_argument("--output", type=Path, help="Also write the JSON runtime receipt here")
    args = parser.parse_args()
    if args.connect is None:
        report = run_listener()
    else:
        with socket.socket(socket.AF_UNIX, socket.SOCK_STREAM) as peer:
            peer.settimeout(10)
            peer.connect(str(args.connect))
            report = {"status": "passed", "pid": os.getpid(), "render": render_over_stream(peer)}
    if args.connect is None:
        report["server_source_sha256"] = hashlib.sha256(
            Path(sys.modules[AndroidIPCServer.__module__].__file__).read_bytes()).hexdigest()
    encoded = json.dumps(report, sort_keys=True)
    if args.output is not None:
        args.output.write_text(encoded + "\n", encoding="utf-8")
    print(encoded)
    return 0 if report["status"] == "passed" else 1


if __name__ == "__main__":
    sys.exit(main())
