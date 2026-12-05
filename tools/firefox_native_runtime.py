"""Real isolated Firefox -> native messaging -> ARE -> canvas integration.

This harness never supplies a replacement renderer or synthetic response. It
operates the installed extension, independently hashes observed pixels, and
retains failed runs. All browser profiles and host registration stay below a
new output directory. No browser sandbox or signature preference is changed.
"""
from __future__ import annotations

import argparse
import base64
import hashlib
import json
import os
from pathlib import Path
import re
import signal
import socket
import subprocess
import time

if __package__:
    from .firefox_addon_smoke import ADDON_ID, Marionette, open_toolbar_action, package_version, sha
else:
    from firefox_addon_smoke import ADDON_ID, Marionette, open_toolbar_action, package_version, sha

HOST_NAME = "space.arelogic.softwaregpu"
OBJ_POSITIONS = [[1, 0, 0], [0, 1, 0], [-1, 0, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]]
OBJ_TRIANGLES = [[0, 1, 4], [1, 2, 4], [2, 3, 4], [3, 0, 4],
                 [1, 0, 5], [2, 1, 5], [3, 2, 5], [0, 3, 5]]


def wait_for(probe, *, timeout=25, label="condition"):
    deadline = time.monotonic() + timeout
    last = None
    while time.monotonic() < deadline:
        last = probe()
        if last:
            return last
        time.sleep(0.15)
    raise TimeoutError("Timed out waiting for " + label)


def inspect_ui(client):
    return client.script("""
      const e=id=>document.getElementById(id);
      return {url:location.href,version:e('version')?.textContent,
        deviceState:e('device-status')?.dataset.state,
        status:e('frame-status')?.textContent,statusState:e('frame-status')?.dataset.state,
        connectDisabled:e('connect-native')?.disabled,renderDisabled:e('render-frame')?.disabled,
        exportDisabled:e('export-receipt')?.disabled,pngExportDisabled:e('export-frame')?.disabled,
        canvasHidden:e('native-frame')?.hidden,
        report:e('native-report')?.textContent};
    """)


def connect_through_ui(client, receipt, *, allow=True):
    """Answer Firefox's real nativeMessaging prompt through its visible button."""
    client.click("#connect-native")
    deadline = time.monotonic() + 25
    prompts = []
    button_selector = ".popup-notification-" + ("primary" if allow else "secondary") + "-button"
    receipt["permissionDecision"] = "allow" if allow else "deny"
    while time.monotonic() < deadline:
        client.command("Marionette:SetContext", {"value": "chrome"})
        prompt = client.script("""
          const n=document.getElementById('addon-webext-permissions-notification');
          const b=n?.querySelector(arguments[0]);
          return {present:!!n,visible:!!b && b.getBoundingClientRect().width>0,
            disabled:!!b?.disabled,name:n?.getAttribute('name'),
            label:b?.label || b?.textContent || '',html:n?.outerHTML || ''};
        """, [button_selector])
        receipt["lastPermissionPrompt"] = prompt
        if prompt["visible"] and not prompt["disabled"]:
            prompts.append(prompt)
            if (prompt["name"] != "ARE SoftwareGPU Diagnostics"
                    or not re.search(r"allow|add" if allow else r"deny", prompt["label"], re.I)):
                raise ValueError("Unexpected native permission confirmation button")
            receipt["permissionButton"] = client.script("""
              const n=document.getElementById('addon-webext-permissions-notification');
              const b=n.querySelector(arguments[0]);
              const label=b.label || b.textContent; b.click(); return label;
            """, [button_selector])
        client.command("Marionette:SetContext", {"value": "content"})
        state = inspect_ui(client)
        if prompts and state["deviceState"] in ("connected", "error"):
            receipt["permissionPrompts"] = prompts
            receipt["connectionUi"] = state
            return state
        time.sleep(0.15)
    receipt["permissionPrompts"] = prompts
    raise TimeoutError("Native connection did not resolve through the real permission flow")


def observed_frame(client, previous_index=None):
    state = inspect_ui(client)
    if state["statusState"] == "error":
        raise RuntimeError(state["status"])
    if state["exportDisabled"] or state["pngExportDisabled"] or state["canvasHidden"]:
        return None
    try:
        report = json.loads(state["report"])
    except (ValueError, TypeError):
        return None
    frame = report.get("response", {}).get("frame", {})
    if frame.get("frame_index") == previous_index:
        return None
    pixels = client.script("""
      const c=document.getElementById('native-frame');
      const p=c.getContext('2d').getImageData(0,0,c.width,c.height).data;
      let raw=''; for(let i=0;i<p.length;i+=8192)
        raw+=String.fromCharCode(...p.subarray(i,i+8192));
      return {width:c.width,height:c.height,base64:btoa(raw)};
    """)
    return {"ui": state, "report": report, "canvas": pixels}


def select_file(client, path):
    """Use WebDriver's real file-input boundary; do not inject a parsed mesh."""
    value = client.command("WebDriver:FindElement", {"using": "css selector", "value": "#obj-file"})["value"]
    client.command("WebDriver:ElementSendKeys", {
        "id": value["element-6066-11e4-a52e-4f735466cecf"], "text": str(path),
    })


def select_file_then_preset(client, path, preset):
    """Select a real file, then a preset while the production File.text is pending.

    The one-shot listener runs after the UI's existing asynchronous listener in
    the same change-event dispatch. It does not replace File.text, parseOBJ or
    the native renderer. The still-populated file input proves the production
    listener has not reached its finally block; waiting for its clearing then
    observes both successful reads and parse failures after the newer selection.
    """
    client.script("""
      const input=document.getElementById('obj-file'), preset=arguments[0];
      delete input.dataset.presetRace;
      input.addEventListener('change', () => {
        const scene=document.getElementById('scene');
        const observed={fileName:input.files[0]?.name,
          fileInputPopulated:input.value !== '',sceneBefore:scene.value};
        scene.value=preset;
        scene.dispatchEvent(new Event('change',{bubbles:true}));
        observed.selectedPreset=scene.value;
        input.dataset.presetRace=JSON.stringify(observed);
      }, {once:true});
      return true;
    """, [preset])
    select_file(client, path)
    state = wait_for(lambda: client.script("""
      const input=document.getElementById('obj-file');
      if (!input.dataset.presetRace || input.value !== '') return null;
      return {...JSON.parse(input.dataset.presetRace),fileReadSettled:true,
        sceneAfter:document.getElementById('scene').value,
        status:document.getElementById('frame-status').textContent,
        statusState:document.getElementById('frame-status').dataset.state};
    """), label="real pending OBJ read completion")
    if (state["fileName"] != path.name or not state["fileInputPopulated"]
            or state["selectedPreset"] != preset):
        raise ValueError("The preset was not selected during the real pending file read")
    return state


def verify_observed_frame(observation, host_hashes, host_receipt):
    """Independent checks of actual native bytes, request binding and canvas."""
    report, canvas = observation["report"], observation["canvas"]
    if report.get("schema") != "are.firefox-render-view.v1":
        raise ValueError("Unexpected native view schema")
    request, response = report["request"], report["response"]
    frame, device, receipt = response["frame"], response["device"], response["receipt"]
    if (request.get("schema") != "are.firefox-native-device.v1" or request.get("command") != "render"
            or response.get("ok") is not True or response.get("id") != request.get("id")
            or response.get("schema") != "are.firefox-native-device.v1"
            or device.get("kind") != "cpu-software" or device.get("backend") != "are-native-cpp"
            or device.get("supports_vulkan_icd") is not False
            or device.get("supports_webgpu_adapter") is not False):
        raise ValueError("Unexpected native response identity")
    binary_hash = device["binary_sha256"]
    if host_hashes.get("native/libare_driver.so") != binary_hash:
        raise ValueError("Native device binary is not in the independently hashed host bundle")
    identity_keys = ("source_sha", "source_dirty", "source_files_sha256", "binary_sha256",
                     "dependencies_sha256", "python_version", "numpy_version")
    for identity in (device, receipt):
        if (identity.get("build_receipt_sha256") != host_hashes["build-receipt.json"]
                or any(identity.get(key) != host_receipt[key] for key in identity_keys)):
            raise ValueError("Native source identity differs from the independently read build receipt")
    job = json.loads(request["payload"])
    request_hash = hashlib.sha256(request["payload"].encode()).hexdigest()
    if (receipt.get("schema") != "are.firefox-native-render.v1"
            or receipt.get("protocol") != "are.driver-adapter-render.v1"
            or receipt.get("device_kind") != "cpu-software" or receipt.get("profile") != "packed-vertex-color"
            or receipt.get("native_draw_calls") != 1 or receipt.get("python_fragment_calls") != 0
            or receipt.get("supports_vulkan_icd") is not False
            or receipt.get("input_vertices") != len(job["mesh"]["positions"])
            or receipt.get("input_triangles") != len(job["mesh"]["triangles"])
            or frame["request_sha256"] != request_hash or frame["width"] != job["width"]
            or frame["height"] != job["height"] or frame["frame_index"] != job["frame"]
            or receipt.get("rgba_sha256") != frame["rgba_sha256"]
            or receipt.get("depth_sha256") != frame["depth_sha256"]):
        raise ValueError("Native frame is not bound to the displayed request")
    rgba = base64.b64decode(frame["rgba_base64"], validate=True)
    displayed = base64.b64decode(canvas["base64"], validate=True)
    if (canvas["width"] != frame["width"] or canvas["height"] != frame["height"]
            or len(rgba) != 4 * frame["width"] * frame["height"] or rgba != displayed
            or receipt.get("rgba_bytes") != len(rgba)
            or hashlib.sha256(rgba).hexdigest() != frame["rgba_sha256"]):
        raise ValueError("Native and canvas pixels differ")
    verification = report["verification"]
    if (verification.get("canvas_matches_native") is not True
            or verification.get("source_identity_stable") is not True
            or verification.get("rgba_transport_sha256") != frame["rgba_sha256"]
            or verification.get("canvas_sha256") != hashlib.sha256(displayed).hexdigest()
            or verification.get("canvas_byte_length") != len(displayed)):
        raise ValueError("UI verification disagrees with independent canvas readback")
    counters = receipt.get("native", receipt)
    if type(counters.get("shaded_samples")) is not int or counters["shaded_samples"] <= 0:
        raise ValueError("No native shaded samples in the actual frame receipt")
    return {"frameIndex": frame["frame_index"], "width": frame["width"], "height": frame["height"],
            "rgbaSha256": frame["rgba_sha256"], "depthSha256ReportedByHost": frame["depth_sha256"],
            "requestSha256": request_hash, "binarySha256": binary_hash,
            "independentCanvasByteMatch": True, "nativeShadedSamples": counters["shaded_samples"],
            "inputVertices": receipt["input_vertices"], "inputTriangles": receipt["input_triangles"],
            "sourceSha": device["source_sha"], "sourceDirty": device["source_dirty"],
            "buildReceiptSha256": device["build_receipt_sha256"], "independentSourceBinding": True}


def host_files(root):
    result = {}
    for path in sorted(root.rglob("*")):
        if path.is_file() and "__pycache__" not in path.parts:
            if path.is_symlink():
                raise ValueError("Host bundle contains an unpinned symlink")
            result[path.relative_to(root).as_posix()] = sha(path)
    if not result or len(result) > 4096:
        raise ValueError("Invalid host bundle inventory")
    return result


def run_case(root, package, install, host_manifest, *, missing_host=False, deny_permission=False):
    root.mkdir(mode=0o700)
    profile, home, downloads = root / "profile", root / "browser-home", root / "downloads"
    for path in (profile, home, downloads):
        path.mkdir(mode=0o700)
    receipt = {"schema": "are.firefox-native-runtime.v1", "passed": False,
               "missingHostCase": missing_host, "permissionDenialCase": deny_permission,
               "packageSha256": sha(package),
               "addonVersion": package_version(package), "harnessSha256": sha(__file__),
               "expectedBrowserBuildId": install["expectedBuildId"],
               "scope": "Real desktop Firefox nativeMessaging, native ARE CPU frames, and canvas readback. No AMO approval, Android validation or browser WebGPU adapter claim."}
    files = install["files"]
    before = {name: sha(spec["path"]) for name, spec in files.items()}
    if any(before[name] != spec["sha256"] for name, spec in files.items()):
        raise ValueError("Pinned Firefox installation changed")
    host_root = host_manifest.parent
    before_host = host_files(host_root)
    host_receipt = json.loads((host_root / "build-receipt.json").read_text())
    for prefix, field in (("snapshot/", "source_files_sha256"), ("deps/", "dependency_files_sha256")):
        actual = {name[len(prefix):]: digest for name, digest in before_host.items() if name.startswith(prefix)}
        if actual != host_receipt[field]:
            raise ValueError("Independently hashed host files differ from the build receipt: " + field)
    dependencies_hash = hashlib.sha256(json.dumps(host_receipt["dependency_files_sha256"],
                                                 sort_keys=True, separators=(",", ":")).encode()).hexdigest()
    if (dependencies_hash != host_receipt["dependencies_sha256"]
            or before_host.get("native/libare_driver.so") != host_receipt["binary_sha256"]
            or sha(host_receipt["python_executable"]) != host_receipt["python_sha256"]):
        raise ValueError("Host dependency, binary or interpreter identity mismatch")
    receipt["browserFilesBefore"] = before
    receipt["hostFilesBefore"] = before_host
    manifest = json.loads(host_manifest.read_text())
    if (manifest.get("name") != HOST_NAME or manifest.get("type") != "stdio"
            or manifest.get("allowed_extensions") != [ADDON_ID]
            or not Path(manifest.get("path", "")).is_absolute()
            or not Path(manifest["path"]).is_file()):
        raise ValueError("Invalid native companion manifest")
    if not missing_host:
        native_dir = home / ".mozilla/native-messaging-hosts"
        native_dir.mkdir(parents=True)
        (native_dir / (HOST_NAME + ".json")).write_bytes(host_manifest.read_bytes())
    receipt["hostManifestRegistered"] = not missing_host
    with socket.socket() as reservation:
        reservation.bind(("127.0.0.1", 0))
        port = reservation.getsockname()[1]
    prefs = {"marionette.port": port, "browser.shell.checkDefaultBrowser": False,
             "browser.aboutwelcome.enabled": False, "browser.startup.homepage_override.mstone": "ignore",
             "browser.download.folderList": 2, "browser.download.dir": str(downloads),
             "browser.download.useDownloadDir": True, "browser.download.always_ask_before_handling_new_types": False,
             "browser.helperApps.neverAsk.saveToDisk": "application/json,image/png"}
    (profile / "user.js").write_text("".join(f"user_pref({json.dumps(k)}, {json.dumps(v)});\n" for k, v in prefs.items()))
    env = os.environ.copy()
    for key in list(env):
        if key in ("DISPLAY", "WAYLAND_DISPLAY", "LD_PRELOAD", "LD_LIBRARY_PATH", "PYTHONPATH", "PYTHONHOME") or key.startswith(("MOZ_DISABLE_", "ARE_", "VK_")):
            env.pop(key, None)
    env.update({"HOME": str(home), "XDG_CONFIG_HOME": str(home / ".config"),
                "XDG_CACHE_HOME": str(home / ".cache"), "PYTHONDONTWRITEBYTECODE": "1",
                "MOZ_REMOTE_ALLOW_SYSTEM_ACCESS": "1"})
    command = [files["firefox"]["path"], "--headless", "--marionette", "--no-remote",
               "--profile", str(profile), "--width", "1440", "--height", "1200", "about:blank"]
    receipt["command"] = command
    receipt["profilePreferences"] = prefs
    client = proc = None
    try:
        with (root / "firefox.stdout.log").open("wb") as out, (root / "firefox.stderr.log").open("wb") as err:
            proc = subprocess.Popen(command, stdout=out, stderr=err, env=env, cwd=root, start_new_session=True)

            def connect():
                if proc.poll() is not None:
                    raise RuntimeError("Firefox exited before Marionette connected")
                try:
                    return Marionette(port)
                except ConnectionRefusedError:
                    return None

            client = wait_for(connect, timeout=40, label="Marionette")
            receipt["session"] = client.command("WebDriver:NewSession")
            caps = receipt["session"].get("capabilities", {})
            if Path(caps.get("moz:profile", "")).resolve() != profile or caps.get("moz:buildID") != install["expectedBuildId"]:
                raise ValueError("Running browser does not match the pinned build/profile")
            client.command("WebDriver:SetTimeouts", {"script": 10000, "pageLoad": 20000, "implicit": 0})
            installed = client.command("Addon:Install", {"path": str(package), "temporary": True})["value"]
            if installed != ADDON_ID:
                raise ValueError("Temporary add-on identity mismatch")
            open_toolbar_action(client, receipt)
            wait_for(lambda: client.script("return !!document.getElementById('connect-native') && !!document.getElementById('version').textContent;"), label="native renderer page")
            initial = inspect_ui(client)
            receipt["initialUi"] = initial
            if (not initial["url"].startswith("moz-extension://") or not initial["url"].endswith("/renderer.html")
                    or initial["version"] != "v" + receipt["addonVersion"]
                    or initial["deviceState"] != "disconnected" or not initial["exportDisabled"]
                    or not initial["pngExportDisabled"]):
                raise ValueError("Unexpected initial native renderer state")
            connection = connect_through_ui(client, receipt, allow=not deny_permission)
            if deny_permission:
                if (connection["deviceState"] != "error" or connection["connectDisabled"]
                        or not connection["renderDisabled"] or not connection["exportDisabled"]
                        or not connection["pngExportDisabled"] or not connection["canvasHidden"]
                        or connection["report"] != "No verified native frame."
                        or "permission" not in connection["status"].lower()
                        or "allow" not in connection["status"].lower()
                        or "install/register" in connection["status"].lower()):
                    raise ValueError("Permission denial did not offer permission-specific recovery without output")
                receipt["permissionDeniedWithoutOutput"] = True
                receipt["permissionRecoveryOffered"] = True
            elif missing_host:
                if (connection["deviceState"] != "error" or not connection["exportDisabled"]
                        or not connection["pngExportDisabled"] or connection["report"] != "No verified native frame."
                        or not connection["canvasHidden"] or "native application" not in connection["status"].lower()):
                    raise ValueError("Missing host was not visibly rejected without fabricated output")
                receipt["missingHostRejected"] = True
            else:
                observations = {}

                def capture(label, previous=None):
                    observation = wait_for(lambda: observed_frame(client, previous), timeout=35, label=label)
                    result = verify_observed_frame(observation, before_host, host_receipt)
                    (root / (label + ".json")).write_text(json.dumps(observation["report"], indent=2) + "\n")
                    (root / (label + ".rgba")).write_bytes(base64.b64decode(observation["canvas"]["base64"], validate=True))
                    observations[label] = result
                    if label in ("initial-frame", "assembly-frame", "imported-obj-frame"):
                        screenshot = client.command("WebDriver:TakeScreenshot", {"id": None, "full": True, "hash": False, "scroll": True, "readback": False})["value"]
                        (root / (label + ".png")).write_bytes(base64.b64decode(screenshot, validate=True))
                        result["screenshotSha256"] = sha(root / (label + ".png"))
                    return observation, result

                first, first_result = capture("initial-frame")
                client.click("#render-frame")
                repeated, repeated_result = capture("repeated-frame", first_result["frameIndex"])
                job_a, job_b = (json.loads(item["report"]["request"]["payload"]) for item in (first, repeated))
                job_a.pop("frame"); job_b.pop("frame")
                if (job_a != job_b or first_result["rgbaSha256"] != repeated_result["rgbaSha256"]
                        or first_result["depthSha256ReportedByHost"] != repeated_result["depthSha256ReportedByHost"]):
                    raise ValueError("Repeated identical view was not deterministic")
                client.script("const e=document.getElementById('yaw');e.value='67';e.dispatchEvent(new Event('input',{bubbles:true}));return e.value;")
                changed, changed_result = capture("changed-view", repeated_result["frameIndex"])
                if changed_result["rgbaSha256"] == repeated_result["rgbaSha256"]:
                    raise ValueError("Changed view produced no pixel change")
                client.script("const e=document.getElementById('scene');e.value='assembly';e.dispatchEvent(new Event('change',{bubbles:true}));return e.value;")
                assembly, assembly_result = capture("assembly-frame", changed_result["frameIndex"])
                client.script("const e=document.getElementById('resolution');e.value='128';e.dispatchEvent(new Event('change',{bubbles:true}));return e.value;")
                small, small_result = capture("small-frame", assembly_result["frameIndex"])
                if small_result["width"] != 128 or small_result["height"] != 128:
                    raise ValueError("Resolution input did not change native and canvas dimensions")
                fixtures = root / "fixtures"
                fixtures.mkdir()
                valid_obj = fixtures / "generated-test-octahedron.obj"
                valid_obj.write_text("# Generated integration-test geometry; not a user asset.\n"
                                     + "".join("v " + " ".join(map(str, p)) + "\n" for p in OBJ_POSITIONS)
                                     + "".join("f " + " ".join(str(i + 1) for i in t) + "\n" for t in OBJ_TRIANGLES))
                select_file(client, valid_obj)
                imported, imported_result = capture("imported-obj-frame", small_result["frameIndex"])
                imported_job = json.loads(imported["report"]["request"]["payload"])
                if (imported_job["mesh"]["positions"] != OBJ_POSITIONS
                        or imported_job["mesh"]["triangles"] != OBJ_TRIANGLES
                        or imported_result["inputVertices"] != 6 or imported_result["inputTriangles"] != 8):
                    raise ValueError("Actual imported OBJ did not reach the native renderer unchanged")
                model_state = client.script("""
                    return {scene:document.getElementById('scene').value,
                        title:document.getElementById('model-title').textContent,
                        vertices:document.getElementById('vertices').textContent,
                        triangles:document.getElementById('triangles').textContent};
                """)
                if model_state != {"scene": "imported", "title": valid_obj.name, "vertices": "6", "triangles": "8"}:
                    raise ValueError("Imported OBJ display does not identify the actual uploaded file")
                receipt["importedObj"] = {"fixture": str(valid_obj), "fixtureSha256": sha(valid_obj),
                                          "fixtureScope": "Generated integration-test geometry, not a production/user asset.",
                                          "actualFileInput": True, "nativeInputCountsMatch": True, "modelUi": model_state}
                client.click("#export-receipt")
                exported = downloads / "are-native-render-evidence.json"
                wait_for(exported.is_file, label="receipt download")
                if json.loads(exported.read_text()) != imported["report"]:
                    raise ValueError("Downloaded native receipt differs from displayed report")
                client.click("#export-frame")
                png = downloads / ("are-native-frame-" + str(imported_result["frameIndex"]) + ".png")
                wait_for(png.is_file, label="PNG download")
                if png.read_bytes()[:8] != b"\x89PNG\r\n\x1a\n":
                    raise ValueError("Frame download is not a PNG")
                screenshot = client.command("WebDriver:TakeScreenshot", {"id": None, "full": True, "hash": False, "scroll": True, "readback": False})["value"]
                (root / "native-renderer.png").write_bytes(base64.b64decode(screenshot, validate=True))
                receipt.update({"frames": observations, "repeatedViewIdentical": True,
                                "changedViewChangedPixels": True, "exportMatchesDom": True,
                                "exportedPngSha256": sha(png), "screenshotSha256": sha(root / "native-renderer.png")})
                invalid_obj = fixtures / "invalid-out-of-range-test.obj"
                invalid_obj.write_text("# Deliberately invalid integration-test geometry.\nv 0 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 99\n")
                receipt["pendingObjPresetRaces"] = {}
                previous = imported_result["frameIndex"]
                for label, fixture in (("pending-valid-obj-preset", valid_obj), ("pending-invalid-obj-preset", invalid_obj)):
                    race = select_file_then_preset(client, fixture, "assembly")
                    receipt["pendingObjPresetRaces"][label] = {"fixtureSha256": sha(fixture), "observed": race}
                    if race["sceneAfter"] != "assembly" or race["statusState"] == "error":
                        raise ValueError("A pending OBJ result replaced or cleared the newer preset: " + label)
                    preset_frame, preset_result = capture(label, previous)
                    if (json.loads(preset_frame["report"]["request"]["payload"])["mesh"]
                            != json.loads(small["report"]["request"]["payload"])["mesh"]
                            or preset_result["rgbaSha256"] != small_result["rgbaSha256"]):
                        raise ValueError("Pending OBJ read changed the newer preset's actual native frame")
                    receipt["pendingObjPresetRaces"][label]["nativePresetPreserved"] = True
                    previous = preset_result["frameIndex"]
                select_file(client, invalid_obj)
                invalid_state = wait_for(lambda: (state if (state := inspect_ui(client))["statusState"] == "error" else None),
                                         label="invalid OBJ rejection")
                if ("Model was not loaded:" not in invalid_state["status"] or not invalid_state["exportDisabled"]
                        or not invalid_state["pngExportDisabled"] or not invalid_state["canvasHidden"]
                        or invalid_state["report"] != "No verified native frame."):
                    raise ValueError("Invalid OBJ retained stale native evidence or was not visibly rejected")
                receipt["invalidObj"] = {"fixtureSha256": sha(invalid_obj), "ui": invalid_state,
                                         "rejected": True, "invalidatedEvidence": True}
                client.click("#render-frame")
                restored, restored_result = capture("restored-before-disconnect", previous)
                receipt["beforeDisconnect"] = {"ui": restored["ui"], "frame": restored_result}
                client.click("#disconnect-native")
                disconnected = inspect_ui(client)
                if (disconnected["deviceState"] != "disconnected" or not disconnected["exportDisabled"]
                        or not disconnected["pngExportDisabled"] or not disconnected["canvasHidden"]
                        or disconnected["report"] != "No verified native frame."):
                    raise ValueError("Disconnect retained usable stale evidence")
                receipt["disconnectInvalidatedEvidence"] = True
                receipt["afterDisconnect"] = disconnected
                client.click("#open-diagnostics")
                wait_for(lambda: client.script("return !!document.getElementById('run');"), label="existing diagnostics link")
                receipt["existingDiagnosticsReachable"] = True
            client.command("Addon:Uninstall", {"id": ADDON_ID})
            receipt["temporaryAddonRemoved"] = True
            receipt["passed"] = True
    except Exception as error:
        receipt["passed"] = False
        receipt["error"] = {"type": type(error).__name__, "message": str(error)}
        if client:
            try:
                client.command("Marionette:SetContext", {"value": "content"})
                receipt["failedUi"] = inspect_ui(client)
            except Exception:
                pass
    finally:
        if client:
            receipt["commands"] = client.commands
            try:
                client.command("Marionette:Quit", {"flags": ["eForceQuit"]})
            except (OSError, EOFError, RuntimeError):
                pass
            client.socket.close()
        if proc:
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                os.killpg(proc.pid, signal.SIGTERM)
                try:
                    proc.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    os.killpg(proc.pid, signal.SIGKILL)
                    proc.wait(timeout=5)
            receipt["launcherExitCode"] = proc.returncode
        receipt["browserUnchanged"] = all(sha(spec["path"]) == before[name] for name, spec in files.items())
        receipt["hostUnchanged"] = host_files(host_root) == before_host
        receipt["packageUnchanged"] = sha(package) == receipt["packageSha256"]
        receipt["passed"] = receipt["passed"] and receipt["browserUnchanged"] and receipt["hostUnchanged"] and receipt["packageUnchanged"]
        (root / "runtime-receipt.json").write_text(json.dumps(receipt, indent=2) + "\n")
    return receipt


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--package", type=Path, required=True)
    parser.add_argument("--install-receipt", type=Path, required=True)
    parser.add_argument("--host-manifest", type=Path, required=True)
    parser.add_argument("--output-dir", type=Path, required=True)
    args = parser.parse_args()
    if os.geteuid() == 0:
        raise SystemExit("Run Firefox as an unprivileged user")
    os.umask(0o077)
    root = args.output_dir.resolve()
    root.mkdir(mode=0o700, parents=True, exist_ok=False)
    package, host = args.package.resolve(strict=True), args.host_manifest.resolve(strict=True)
    install = json.loads(args.install_receipt.read_text())
    results = {}
    for name, missing, denied in (("permission-denied", False, True), ("missing-host", True, False),
                                  ("native-render", False, False)):
        try:
            receipt = run_case(root / name, package, install, host, missing_host=missing, deny_permission=denied)
        except Exception as error:
            # Installation/preflight checks also retain an explicit failed receipt.
            receipt = {"schema": "are.firefox-native-runtime.v1", "passed": False,
                       "missingHostCase": missing, "permissionDenialCase": denied, "phase": "case-did-not-return",
                       "error": {"type": type(error).__name__, "message": str(error)},
                       "scope": "No successful browser runtime assertion; the case failed before returning."}
            (root / name).mkdir(mode=0o700, exist_ok=True)
            (root / name / "case-error.json").write_text(json.dumps(receipt, indent=2) + "\n")
            if not (root / name / "runtime-receipt.json").exists():
                (root / name / "runtime-receipt.json").write_text(json.dumps(receipt, indent=2) + "\n")
        results[name] = {"passed": receipt["passed"], "receiptSha256": sha(root / name / "runtime-receipt.json"),
                         "error": receipt.get("error"), "frames": receipt.get("frames")}
        print(json.dumps({"case": name, **results[name]}), flush=True)
    summary = {"schema": "are.firefox-native-runtime-summary.v1", "passed": all(v["passed"] for v in results.values()),
               "cases": results}
    (root / "summary.json").write_text(json.dumps(summary, indent=2) + "\n")
    return 0 if summary["passed"] else 1


if __name__ == "__main__":
    raise SystemExit(main())
