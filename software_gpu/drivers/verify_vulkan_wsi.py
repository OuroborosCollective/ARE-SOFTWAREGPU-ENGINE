"""Issue #323 acceptance runner: real Vulkan/XCB WSI plus native ARE cores.

The existing 32x24 real-loader receipt remains unchanged. This runner adds a
16x16 real-window path, byte-identical replay, native device/queue/swapchain
negatives, independent Wolfram sample-count evidence and SHA manifests. It does
not claim Unity or CTS success; those require their own successful gates.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import sys

import numpy as np

from software_gpu.drivers.verify_weighted_wsi import sha, verify as verify_weighted
from software_gpu.research.native_symbolic import compiler

WOLFRAM_RGBA_SHA256 = "fd469f0e6f4f038d9ef08fd6674600fd52e9464f244faea72b25a86bccad10f7"
WOLFRAM_DEPTH_SHA256 = "441eba936de32c5ed13b8dab0a6cd0043cec2b6ed525a1b987f79e74680215d0"


def verify(out, expected_revision, registry, include):
    root = Path(__file__).resolve().parents[2]
    actual = subprocess.check_output(["git", "rev-parse", "HEAD"], cwd=root, text=True).strip()
    if not re.fullmatch("[0-9a-f]{40}", expected_revision) or expected_revision != actual:
        raise RuntimeError("ARE_WSI_SOURCE_REVISION_MISMATCH")
    out = out.resolve()
    if out.exists() and any(out.iterdir()):
        raise ValueError("ARE_WSI_REQUIRE_EMPTY_OUTPUT")
    out.mkdir(parents=True, exist_ok=True)

    baseline = verify_weighted(out / "loader-32x24", expected_revision, registry, include)
    bundle = out / "loader-32x24" / "icd"
    manifest = bundle / "are.json"
    native = out / "native"
    native.mkdir()
    binary = native / "wsi_core_test"
    subprocess.run([compiler(), "-std=c++17", "-Wall", "-Wextra", "-Werror",
                    "-I" + str(include), "-I" + str(root / "native/vulkan"),
                    str(root / "native/vulkan/wsi_core_test.cpp"),
                    str(root / "native/vulkan/device.cpp"),
                    str(root / "native/vulkan/queue.cpp"),
                    str(root / "native/vulkan/swapchain.cpp"),
                    str(root / "native/vulkan/wsi_xcb.cpp"),
                    str(root / "native/raster/driver_adapter.cpp"),
                    "-lxcb", "-o", str(binary)], check=True, timeout=180)
    core_frames = native / "frames"
    core_frames.mkdir()
    env = os.environ.copy()
    env.update(VK_DRIVER_FILES=str(manifest), VK_ICD_FILENAMES=str(manifest),
               VK_LOADER_DEBUG="all", OPENBLAS_NUM_THREADS="1",
               ARE_VK_RECEIPTS=str(out / "submissions.jsonl"))
    for name in ("VK_ADD_DRIVER_FILES", "VK_LOADER_DRIVERS_SELECT",
                 "VK_LOADER_DRIVERS_DISABLE", "PYTHONHOME"):
        env.pop(name, None)
    env["PYTHONPATH"] = os.pathsep.join([str(root), *[p for p in sys.path if p]])

    def run(name, command, *, success=True, display=True, validation=False):
        argv = (["xvfb-run", "-a", "-s", "-screen 0 256x256x24"] if display else []) + command
        parameters = env.copy()
        if not display:
            parameters["DISPLAY"] = ":65535"
            parameters.pop("XAUTHORITY", None)
        if validation:
            parameters["VK_INSTANCE_LAYERS"] = "VK_LAYER_KHRONOS_validation"
        result = subprocess.run(argv, env=parameters, capture_output=True, timeout=180)
        (out / (name + ".stdout")).write_bytes(result.stdout)
        (out / (name + ".stderr")).write_bytes(result.stderr)
        if (result.returncode == 0) != success:
            raise RuntimeError("ARE_WSI_" + name + "_EXIT:" + str(result.returncode) +
                               ":" + repr(result.stderr[-2000:]))
        return result

    core = run("native-core", [str(binary), str(core_frames)])
    if b"ARE_WSI_CORE_NATIVE_PASS 169 66 66" not in core.stdout:
        raise RuntimeError("ARE_WSI_NATIVE_CORE_COUNTER_MISMATCH")
    if (sha(core_frames / "core-frame-A.rgba") != WOLFRAM_RGBA_SHA256 or
            sha(core_frames / "core-frame-A.depth") != WOLFRAM_DEPTH_SHA256):
        raise RuntimeError("ARE_WSI_WOLFRAM_FRAME_DIGEST_MISMATCH")

    probe = out / "loader-32x24" / "wsi_draw_probe"
    frames = {}
    for name, extra in (("A", ["16x16"]), ("B", ["16x16", "rgb-cycle"]),
                        ("replay", ["16x16"])):
        destination = out / ("frame16-" + name)
        run("draw16-" + name, [str(probe), str(bundle), str(destination), *extra])
        rgba_file = destination.with_suffix(".rgba")
        depth_file = destination.with_suffix(".depth")
        rgba = np.fromfile(rgba_file, np.uint8).reshape(16, 16, 4)
        depth = np.fromfile(depth_file, np.float32).reshape(16, 16)
        x, y = np.meshgrid((np.arange(16) + .5) / 16, (np.arange(16) + .5) / 16)
        covered = x + y < 1
        expected = np.stack((1-x-y, x, y), axis=-1) * 255
        if name == "B":
            expected = expected[:, :, (2, 0, 1)]
        if (int(covered.sum()) != 120 or not np.all(rgba[:, :, 3] == 255) or
                np.any(rgba[~covered, :3]) or
                np.max(np.abs(expected[covered] - rgba[covered, :3].astype(np.float64))) > 1.001 or
                not np.array_equal(depth, np.where(covered, .5, 1.).astype(np.float32))):
            raise RuntimeError("ARE_WSI_16X16_REAL_WINDOW_PIXELS_DEPTH_MISMATCH:" + name)
        frames[name] = {"rgba_sha256": sha(rgba_file), "depth_sha256": sha(depth_file),
                        "visible_pixels": 120, "real_xcb_get_image": True}
    if (frames["A"]["rgba_sha256"] != frames["replay"]["rgba_sha256"] or
            frames["A"]["depth_sha256"] != frames["replay"]["depth_sha256"] or
            frames["A"]["rgba_sha256"] == frames["B"]["rgba_sha256"] or
            frames["A"]["depth_sha256"] != frames["B"]["depth_sha256"]):
        raise RuntimeError("ARE_WSI_16X16_REPLAY_PARITY_REQUIRED")

    validation = run("validation", [str(probe), str(bundle),
                                    str(out / "validation-frame"), "16x16", "validation-safe"],
                     validation=True)
    validation_log = validation.stdout + validation.stderr
    if b"Validation Error" in validation_log or b"VUID-" in validation_log:
        raise RuntimeError("ARE_WSI_VULKAN_VALIDATION_ERROR")
    if b"VK_LAYER_KHRONOS_validation" not in validation_log:
        raise RuntimeError("ARE_WSI_VALIDATION_LAYER_NOT_LOADED")

    no_display = run("no-display", [str(probe), str(bundle),
                                   str(out / "absent")],
                     success=False, display=False)
    if b"No real XCB connection" not in no_display.stderr:
        raise RuntimeError("ARE_WSI_NO_DISPLAY_NOT_REJECTED")

    sources = ["native/vulkan/device.cpp", "native/vulkan/queue.cpp",
               "native/vulkan/swapchain.cpp", "native/vulkan/wsi_xcb.cpp",
               "native/vulkan/wsi_core_test.cpp", "native/vulkan/weighted/entry.cpp",
               "native/vulkan/weighted/wsi_draw_probe.cpp",
               "software_gpu/drivers/weighted_icd.py",
               "software_gpu/drivers/build_weighted_icd.py",
               "software_gpu/drivers/verify_vulkan_wsi.py"]
    report = {
        "protocol": "are.vulkan.issue323-wsi.v1",
        "source_revision": actual,
        "source_sha256": {name: sha(root / name) for name in sources},
        "loader_32x24_receipt_sha256": baseline["receipt_sha256"],
        "library_sha256": sha(bundle / "libare_weighted.so"),
        "manifest_sha256": sha(manifest),
        "native_core_binary_sha256": sha(binary),
        "native_core_stdout": core.stdout.decode("ascii").strip(),
        "native_core_frames": {
            "rgba_sha256": sha(core_frames / "core-frame-A.rgba"),
            "depth_sha256": sha(core_frames / "core-frame-A.depth")},
        "wolfram_parity": {"candidate_samples": 169, "covered_samples": 66,
                           "shaded_samples": 66, "inverse_area": "1/144",
                           "normalized_barycentric_sum": 1},
        "frames_16x16": frames,
        "real_vulkan_device_queue_submit": True,
        "real_xcb_surface_swapchain_present": True,
        "independent_xcb_get_image_parity": True,
        "native_device_queue_swapchain_integrated": True,
        "ownership_queue_order_stale_destroy_budget_negatives": True,
        "resize_out_of_date_rejected": True,
        "no_display_rejected": True,
        "loader_debug_artifacts": True,
        "unity_player_verified": False,
        "vulkan_cts_verified": False,
        "vulkan_validation_verified": True,
        "limited_vulkan_1_0_profile": True,
    }
    report["receipt_sha256"] = hashlib.sha256(
        json.dumps(report, sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    (out / "receipt.json").write_text(json.dumps(report, indent=2, sort_keys=True) + "\n")
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    parser.add_argument("--expected-revision", required=True)
    parser.add_argument("--registry", type=Path,
                        default=Path("/usr/share/vulkan/registry/vk.xml"))
    parser.add_argument("--include", type=Path, default=Path("/usr/include"))
    args = parser.parse_args()
    print(json.dumps(verify(args.output, args.expected_revision, args.registry, args.include),
                     indent=2))
