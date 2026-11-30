#!/usr/bin/env python3
"""Exercise the real GeckoView/JNI path on a job-owned Android emulator.

Expected pixels are an independent analytic test oracle, never runtime output.
Only an installed APK, actual UI clicks and app-private file readbacks can
produce the final runtime receipt. No physical Android device is addressed.
"""
import argparse
import hashlib
import json
import os
from pathlib import Path
import re
import struct
import subprocess
import tempfile
import time
import xml.etree.ElementTree as ET
from zipfile import ZipFile

if __package__:
    from .android_emulator_smoke import assert_serial_unused
    from .android_release import write_json
    from .platform_release import digest
    from .release_gate import ReleaseGateError
else:
    from android_emulator_smoke import assert_serial_unused
    from android_release import write_json
    from platform_release import digest
    from release_gate import ReleaseGateError


PACKAGE = "de.arelorian.softwaregpu.gecko"
BUILD_ASSET = "assets/are-gecko-build.json"
WIDTH = HEIGHT = 64
RGBA_BYTES = WIDTH * HEIGHT * 4
MAX_JSON_BYTES = 65536
RENDER_BUTTON = "ARE Render fixed scene"
REJECT_BUTTON = "ARE Check rejection"
RESTART_BUTTON = "ARE Restart diagnostic"
STATUS_RESOURCE_ID = PACKAGE + ":id/bridge_status"
BUILD_TOOLS_VERSION = "37.0.0"


def expected_rgba():
    """Analytic top-left coverage of (0,0),(0,64),(64,0), opaque RGBA8."""
    return bytes(channel for y in range(HEIGHT) for x in range(WIDTH)
                 for channel in ((255, 0, 0, 255) if x + y < 63 else (0, 0, 0, 255)))


def verify_pixels(rgba):
    if len(rgba) != RGBA_BYTES:
        raise ReleaseGateError("Native pixel readback has the wrong byte count")
    if rgba != expected_rgba():
        raise ReleaseGateError("Native pixel readback differs from the independent triangle oracle")
    return hashlib.sha256(rgba).hexdigest()


def require_equal(record, key, expected):
    actual = record.get(key)
    if type(actual) is not type(expected) or actual != expected:
        raise ReleaseGateError("Unexpected GeckoView evidence field: " + key)


def verify_render_receipt(record, rgba, build, request_id, native_invocations):
    if not isinstance(record, dict):
        raise ReleaseGateError("Render evidence must be a JSON object")
    pixel_hash = verify_pixels(rgba)
    required = {
        "schema": "are.geckoview-render.v1", "request_id": request_id,
        "scene": "triangle64-v1", "source_sha": build["source_sha"],
        "native_source_sha256": build["native_source_sha256"],
        "geckoview_version": build["geckoview_version"],
        "width": WIDTH, "height": HEIGHT, "rgba_bytes": RGBA_BYTES,
        "red_pixels": 2016, "rgba_sha256": pixel_hash,
        "browser_rgba_sha256": pixel_hash, "canvas_rgba_sha256": pixel_hash,
        "native_abi": "x86_64", "native_invocations": native_invocations,
        "draw_counts": [4096, 2016, 2016], "render_on_ui_thread": False,
        "bridge_acknowledged": True,
    }
    for key, expected in required.items():
        require_equal(record, key, expected)
    if (type(record.get("native_render_ns")) is not int
            or not 0 < record["native_render_ns"] < 60_000_000_000):
        raise ReleaseGateError("Missing or unbounded actual native render duration")
    return pixel_hash


def verify_rejection(record, build):
    if not isinstance(record, dict):
        raise ReleaseGateError("Rejection evidence must be a JSON object")
    for key, expected in {
        "schema": "are.geckoview-rejection.v1", "request_id": "reject-3",
        "source_sha": build["source_sha"], "error": "UNSUPPORTED_SCENE",
        "bridge_acknowledged": True, "native_invocations": 2,
    }.items():
        require_equal(record, key, expected)


def button_center(xml, description):
    """Use current accessibility bounds; never guess screen coordinates."""
    matches = []
    for node in ET.fromstring(xml).iter("node"):
        if (node.get("package") == PACKAGE and node.get("content-desc") == description
                and node.get("enabled") == "true" and node.get("clickable") == "true"):
            bounds = re.fullmatch(r"\[(\d+),(\d+)\]\[(\d+),(\d+)\]", node.get("bounds", ""))
            if not bounds:
                raise ReleaseGateError("Observed button has invalid accessibility bounds")
            x0, y0, x1, y1 = map(int, bounds.groups())
            if x1 <= x0 or y1 <= y0:
                raise ReleaseGateError("Observed button has empty accessibility bounds")
            matches.append(((x0 + x1) // 2, (y0 + y1) // 2))
    if len(matches) != 1:
        raise ReleaseGateError("Expected one enabled control: " + description)
    return matches[0]


def bridge_status(xml):
    matches = [node.get("text", "") for node in ET.fromstring(xml).iter("node")
               if node.get("package") == PACKAGE and node.get("resource-id") == STATUS_RESOURCE_ID]
    if len(matches) != 1:
        return ""
    return matches[0]


def wait_for_status(capture, expected, *, timeout_seconds=30, interval_seconds=0.5):
    """Observe the UI until its asynchronous update arrives, with a hard deadline."""
    deadline = time.monotonic() + timeout_seconds
    observed = ""
    while time.monotonic() < deadline:
        xml = capture()
        observed = bridge_status(xml)
        if "Fehler" in observed:
            raise ReleaseGateError("Actual GeckoView UI reported: " + observed)
        # A slow observation cannot convert an expired deadline into success.
        if time.monotonic() >= deadline:
            break
        if observed == expected:
            return xml
        remaining = deadline - time.monotonic()
        if remaining > 0:
            time.sleep(min(interval_seconds, remaining))
    raise ReleaseGateError(f"Actual UI did not reach {expected!r} before its deadline; last status: {observed!r}")


def export_readback(directory, name, data):
    """Preserve each exported observation once, including before an app restart."""
    if not re.fullmatch(r"(?:restarted-)?(?:render-[12]|reject-3)\.(?:json|rgba)", name):
        raise ReleaseGateError("Unexpected evidence export name")
    with (Path(directory) / name).open("xb") as target:
        target.write(data)


def verify_elf_header(header, abi):
    if (len(header) < 20 or header[:6] != b"\x7fELF\x02\x01"
            or struct.unpack_from("<H", header, 16)[0] != 3
            or struct.unpack_from("<H", header, 18)[0] != {"x86_64": 62, "arm64-v8a": 183}[abi]):
        raise ReleaseGateError("Native library ELF architecture does not match " + abi)


def inspect_apk(apk, abi, expected_build):
    """Inspect an actual split APK; no archive data is extracted or executed."""
    path = Path(apk)
    if not path.is_file() or path.is_symlink() or not 0 < path.stat().st_size <= 300 * 1024 * 1024:
        raise ReleaseGateError("Missing or oversized regular prototype APK")
    with ZipFile(path) as archive:
        names = archive.namelist()
        if len(names) != len(set(names)):
            raise ReleaseGateError("Ambiguous duplicate APK members")
        info = archive.getinfo(BUILD_ASSET)
        if not 0 < info.file_size <= MAX_JSON_BYTES:
            raise ReleaseGateError("Oversized or empty embedded build identity")
        build = json.loads(archive.read(info).decode("utf-8"))
        if build != expected_build:
            raise ReleaseGateError("Embedded build identity differs from this source checkout")
        abis = {name.split("/")[1] for name in names if name.startswith("lib/") and name.endswith(".so")}
        if abis != {abi}:
            raise ReleaseGateError("Split APK contains an unexpected ABI set")
        libraries = [name for name in names if name.startswith("lib/") and name.endswith(".so")]
        if not {f"lib/{abi}/libare_gecko_renderer.so", f"lib/{abi}/libxul.so"}.issubset(libraries):
            raise ReleaseGateError("Prototype JNI or GeckoView native library is missing")
        for name in libraries:
            with archive.open(name) as handle:
                verify_elf_header(handle.read(20), abi)
    return {"name": path.name, "bytes": path.stat().st_size, "sha256": digest(path), "abi": abi}


def checked_tool(*args):
    process = subprocess.run([str(arg) for arg in args], capture_output=True, text=True,
                             encoding="utf-8", timeout=90)
    if process.returncode:
        raise ReleaseGateError(f"{Path(str(args[0])).name} failed with exit {process.returncode}: "
                               + process.stderr[-2000:])
    return process.stdout


def verify_signature_and_manifest(apk):
    sdk = Path(os.environ.get("ANDROID_HOME") or os.environ["ANDROID_SDK_ROOT"])
    tools = sdk / "build-tools" / BUILD_TOOLS_VERSION
    badging = checked_tool(tools / "aapt", "dump", "badging", apk)
    if (not re.search(r"^package: name='" + re.escape(PACKAGE) + r"'", badging, re.M)
            or not re.search(r"^application-debuggable\s*$", badging, re.M)):
        raise ReleaseGateError("Smoke requires the isolated debuggable prototype package")
    signature = checked_tool(tools / "apksigner", "verify", "--verbose", "--print-certs", apk)
    if "Verified using v2 scheme (APK Signature Scheme v2): true" not in signature:
        raise ReleaseGateError("Actual prototype APK v2 signature verification failed")
    checked_tool(tools / "zipalign", "-c", "-P", "16", "4", apk)
    return signature


def parse_total_pss(meminfo):
    match = re.search(r"\bTOTAL PSS:\s*(\d+)\b", meminfo)
    if not match or int(match.group(1)) < 1:
        raise ReleaseGateError("Android did not expose an actual TOTAL PSS sample")
    return int(match.group(1))


def checkout_build_identity(sha):
    """Recompute from checked-out sources, independently of the packaged asset."""
    if __package__:
        from .geckoview_build_identity import build_identity
    else:
        from geckoview_build_identity import build_identity
    return build_identity(sha)


def run_smoke(apk, arm64_apk, sha, output_dir, avd, expected_build):
    output = Path(output_dir)
    # A failed repeat must never retain a previous passing runtime receipt.
    output.mkdir(parents=True, exist_ok=False)
    if not re.fullmatch(r"[0-9a-f]{40}", sha) or expected_build.get("source_sha") != sha:
        raise ReleaseGateError("Prototype source identity is invalid")
    packages = [inspect_apk(apk, "x86_64", expected_build), inspect_apk(arm64_apk, "arm64-v8a", expected_build)]
    for path, metadata in zip((apk, arm64_apk), packages):
        (output / f"signature-{metadata['abi']}.txt").write_text(verify_signature_and_manifest(path), encoding="utf-8")
    write_json(output / "build-identity.json", expected_build)
    write_json(output / "apk-inspection.json", {"signing_scope": "debug-test-only", "apks": packages})

    sdk = Path(os.environ.get("ANDROID_HOME") or os.environ["ANDROID_SDK_ROOT"])
    adb = sdk / "platform-tools/adb"
    serial = "emulator-5554"
    assert_serial_unused(checked_tool(adb, "devices"), serial)

    def command(*args, timeout=40, check=True, binary=False):
        process = subprocess.run([str(adb), "-s", serial, *map(str, args)], capture_output=True,
                                 timeout=timeout)
        if check and process.returncode:
            raise ReleaseGateError(f"adb {args[0]} failed: " + process.stderr[-2000:].decode("utf-8", errors="replace"))
        return process.stdout if binary else process.stdout.decode("utf-8", errors="strict").strip()

    def snapshot(label):
        command("shell", "uiautomator", "dump", "/sdcard/are-gecko-window.xml", timeout=45)
        xml = command("shell", "cat", "/sdcard/are-gecko-window.xml")
        (output / f"{label}-ui.xml").write_text(xml, encoding="utf-8")
        (output / f"{label}.png").write_bytes(command("exec-out", "screencap", "-p", binary=True))
        return xml

    def private_name(name):
        if not re.fullmatch(r"(?:render-[12]\.(?:json|rgba)|reject-3\.(?:json|rgba))", name):
            raise ReleaseGateError("Unexpected private readback name")

    def private_exists(name):
        private_name(name)
        process = subprocess.run([str(adb), "-s", serial, "shell", "run-as", PACKAGE,
                                  "test", "-e", "files/" + name], capture_output=True, timeout=40)
        if process.returncode not in (0, 1) or process.stdout or process.stderr:
            raise ReleaseGateError("Cannot inspect app-private evidence existence: "
                                   + process.stderr[-2000:].decode("utf-8", errors="replace"))
        return process.returncode == 0

    def private_read(name, maximum):
        private_name(name)
        data = command("exec-out", "run-as", PACKAGE, "head", "-c", maximum + 1, "files/" + name,
                       binary=True)
        if len(data) > maximum:
            raise ReleaseGateError("App-private readback exceeds its byte budget")
        return data

    def wait_receipt(name, export_name=None):
        exported = export_name or name
        for attempt in range(60):
            if private_exists(name):
                data = private_read(name, MAX_JSON_BYTES)
                record = json.loads(data.decode("utf-8"))
                export_readback(output, exported, data)
                return record
            if attempt % 10 == 0:
                print("Waiting for actual GeckoView roundtrip " + name, flush=True)
                if "Fehler" in bridge_status(snapshot("waiting-" + exported.removesuffix(".json"))):
                    raise ReleaseGateError("Actual GeckoView UI reported a bridge error")
            time.sleep(1)
        raise ReleaseGateError("No acknowledged GeckoView roundtrip receipt: " + name)

    def verify_installed_apk():
        remote = command("shell", "pm", "path", PACKAGE)
        if not re.fullmatch(r"package:/data/app/[^\r\n]+/base\.apk", remote):
            raise ReleaseGateError("Installed prototype did not expose one APK")
        with tempfile.TemporaryDirectory(prefix="are-gecko-installed-") as directory:
            readback = Path(directory) / "installed.apk"
            command("pull", remote.removeprefix("package:"), readback, timeout=90)
            if digest(readback) != packages[0]["sha256"]:
                raise ReleaseGateError("Installed APK bytes differ from inspected APK")

    log = (output / "emulator.log").open("wb")
    emulator = subprocess.Popen([str(sdk / "emulator/emulator"), "-avd", avd, "-port", "5554",
                                 "-no-window", "-no-audio", "-no-boot-anim", "-no-snapshot", "-wipe-data",
                                 "-gpu", "swiftshader_indirect", "-accel", "on"], stdout=log, stderr=subprocess.STDOUT)
    installed = False
    try:
        for attempt in range(90):
            if emulator.poll() is not None:
                raise ReleaseGateError("Owned emulator stopped before boot; inspect emulator.log")
            if command("shell", "getprop", "sys.boot_completed", check=False) == "1":
                break
            if attempt % 6 == 0:
                print(f"Waiting for real GeckoView emulator boot ({attempt * 5}s)", flush=True)
            time.sleep(5)
        else:
            raise ReleaseGateError("Owned emulator boot timed out")
        if (emulator.poll() is not None or command("shell", "getprop", "ro.kernel.qemu") != "1"
                or command("shell", "getprop", "ro.build.version.sdk") != "35"
                or command("shell", "getprop", "ro.product.cpu.abi") != "x86_64"):
            raise ReleaseGateError("Runtime requires our live API35 x86_64 emulator")
        command("shell", "input", "keyevent", "82")
        if command("shell", "pm", "path", PACKAGE, check=False).startswith("package:"):
            raise ReleaseGateError("Prototype was already installed on the fresh emulator")
        installation = command("install", "--no-streaming", Path(apk).resolve(), timeout=90)
        (output / "install.txt").write_text(installation + "\n", encoding="utf-8")
        if not installation.splitlines() or installation.splitlines()[-1] != "Success":
            raise ReleaseGateError("Prototype APK installation was not acknowledged")
        installed = True
        started = time.monotonic()
        launched = command("shell", "am", "start", "-W", "-n", PACKAGE + "/.MainActivity", timeout=90)
        (output / "activity-start.txt").write_text(launched + "\n", encoding="utf-8")
        total = re.search(r"^TotalTime:\s*(\d+)\s*$", launched, re.M)
        if not re.search(r"^Status: ok$", launched, re.M) or not total:
            raise ReleaseGateError("Actual Activity startup status/time missing")
        xml = wait_for_status(lambda: snapshot("ready"), "Bereit", timeout_seconds=90)
        button_center(xml, RENDER_BUTTON)
        ready_ms = round((time.monotonic() - started) * 1000)
        frames, records = [], []
        for number in (1, 2):
            xml = snapshot(f"before-render-{number}")
            x, y = button_center(xml, RENDER_BUTTON)
            command("shell", "input", "tap", x, y)
            record = wait_receipt(f"render-{number}.json")
            rgba = private_read(f"render-{number}.rgba", RGBA_BYTES)
            export_readback(output, f"render-{number}.rgba", rgba)
            verify_render_receipt(record, rgba, expected_build, f"render-{number}", number)
            wait_for_status(lambda: snapshot(f"after-render-{number}"), "Bild geprüft")
            frames.append(rgba)
            records.append(record)
        if frames[0] != frames[1]:
            raise ReleaseGateError("Repeated fixed native scene changed bytes")
        x, y = button_center(snapshot("before-rejection"), REJECT_BUTTON)
        command("shell", "input", "tap", x, y)
        rejection = wait_receipt("reject-3.json")
        verify_rejection(rejection, expected_build)
        if private_exists("reject-3.rgba"):
            raise ReleaseGateError("Rejected scene produced a pixel file")
        wait_for_status(lambda: snapshot("after-rejection"), "Auftrag abgewiesen")

        # This is a healthy user-controlled Activity recreation, not fault injection.
        # Its original acknowledged evidence has already been exported above.
        verify_installed_apk()
        original_pid = command("shell", "pidof", PACKAGE)
        if not re.fullmatch(r"[1-9][0-9]*", original_pid):
            raise ReleaseGateError("Expected one live host process before Activity restart")
        xml = wait_for_status(lambda: snapshot("before-restart"), "Auftrag abgewiesen")
        x, y = button_center(xml, RESTART_BUTTON)
        restarted = time.monotonic()
        command("shell", "input", "tap", x, y)
        wait_for_status(lambda: snapshot("restarted-ready"), "Bereit", timeout_seconds=90)
        restart_ready_ms = round((time.monotonic() - restarted) * 1000)
        if command("shell", "pidof", PACKAGE) != original_pid:
            raise ReleaseGateError("Controlled Activity restart changed the Android host process")
        previous_names = [f"{request}.{suffix}" for request in ("render-1", "render-2", "reject-3")
                          for suffix in ("json", "rgba")]
        for name in previous_names:
            if private_exists(name):
                raise ReleaseGateError("Previous app-private evidence survived Activity restart: " + name)
        x, y = button_center(snapshot("before-restarted-render-1"), RENDER_BUTTON)
        command("shell", "input", "tap", x, y)
        restart_record = wait_receipt("render-1.json", export_name="restarted-render-1.json")
        restart_rgba = private_read("render-1.rgba", RGBA_BYTES)
        export_readback(output, "restarted-render-1.rgba", restart_rgba)
        verify_render_receipt(restart_record, restart_rgba, expected_build, "render-1", 1)
        if restart_rgba != frames[0]:
            raise ReleaseGateError("Controlled Activity restart changed the fixed scene bytes")
        wait_for_status(lambda: snapshot("after-restarted-render-1"), "Bild geprüft")
        for name in previous_names:
            if not name.startswith("render-1.") and private_exists(name):
                raise ReleaseGateError("Previous app-private evidence reappeared after restart: " + name)
        meminfo = command("shell", "dumpsys", "meminfo", PACKAGE)
        (output / "meminfo.txt").write_text(meminfo + "\n", encoding="utf-8")
        total_pss_kib = parse_total_pss(meminfo)
        if command("shell", "pidof", PACKAGE) != original_pid:
            raise ReleaseGateError("Original host process is not alive after restarted rendering")
        verify_installed_apk()
        if command("uninstall", PACKAGE) != "Success":
            raise ReleaseGateError("Prototype uninstall failed")
        installed = False
        if command("shell", "pm", "path", PACKAGE, check=False).startswith("package:"):
            raise ReleaseGateError("Prototype remained after uninstall")
        receipt = {
            "schema": "are.geckoview-emulator-smoke.v1", "passed": True,
            "source_sha": sha, "native_source_sha256": expected_build["native_source_sha256"],
            "geckoview_version": expected_build["geckoview_version"], "apks": packages,
            "signing_scope": "debug-test-only", "device_kind": "emulator", "android_api": 35,
            "executed_abi": "x86_64", "arm64_runtime_verified": False,
            "checks": {name: True for name in ("install", "launch", "actual_ui_clicks", "gecko_roundtrip",
                       "jni_native_pixels", "browser_pixel_hash", "canvas_pixel_hash", "full_pixel_oracle",
                       "repeat_identical_bytes", "unsupported_scene_rejected", "controlled_activity_restart",
                       "installed_apk_before_restart", "installed_apk_bytes", "uninstall")},
            "restart": {"scope": "healthy controlled Activity.recreate via observed native UI button",
                        "fault_injection": False, "same_process": True, "previous_receipts_cleared": True,
                        "request_id": restart_record["request_id"],
                        "native_invocations": restart_record["native_invocations"],
                        "rgba_sha256": restart_record["rgba_sha256"]},
            "observations": {"activity_total_time_ms": int(total.group(1)), "bridge_ready_wall_ms": ready_ms,
                             "total_pss_kib": total_pss_kib,
                             "native_render_ns": [record["native_render_ns"] for record in records],
                             "restart_ready_wall_ms": restart_ready_ms,
                             "restarted_native_render_ns": restart_record["native_render_ns"]},
            "rgba_sha256": verify_pixels(frames[0]),
            "scope": "Real GeckoView roundtrip and fixed native CPU scene on x86_64 emulator; ARM64 built only. "
                     "Includes a healthy controlled Activity restart in the same process; no fault injection. "
                     "No browser GPU backend replacement, device benchmark, or production-signed release.",
        }
        write_json(output / "geckoview-emulator-smoke.json", receipt)
        return receipt
    finally:
        try:
            if emulator.poll() is None:
                try:
                    (output / "logcat.txt").write_text(command("logcat", "-d", "-t", "5000", check=False), encoding="utf-8")
                    if installed:
                        snapshot("failure")
                        command("uninstall", PACKAGE, check=False)
                    command("emu", "kill", check=False)
                except (OSError, UnicodeError, ET.ParseError, subprocess.TimeoutExpired, ReleaseGateError) as error:
                    (output / "cleanup-error.txt").write_text(str(error) + "\n", encoding="utf-8")
        finally:
            if emulator.poll() is None:
                emulator.terminate()
                try:
                    emulator.wait(timeout=15)
                except subprocess.TimeoutExpired:
                    emulator.kill()
                    emulator.wait(timeout=5)
            log.close()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--apk", type=Path, required=True, help="The x86_64 debug split")
    parser.add_argument("--arm64-apk", type=Path, required=True, help="The ARM64 debug split; inspected, not executed")
    parser.add_argument("--sha", required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    parser.add_argument("--avd", default="are_release")
    args = parser.parse_args()
    build = checkout_build_identity(args.sha)
    print(json.dumps(run_smoke(args.apk, args.arm64_apk, args.sha, args.output_dir, args.avd, build), sort_keys=True))


if __name__ == "__main__":
    main()
