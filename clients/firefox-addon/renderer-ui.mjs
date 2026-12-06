import { NativeDeviceConnection, pendingPlatformState, resolveNativePlatform, sha256 } from "./native-device.mjs";
import { sphereMesh, assemblyMesh, parseOBJ, MAX_OBJ_BYTES } from "./mesh.mjs";

const el = id => document.getElementById(id);
const canvas = el("native-frame");
const context = canvas.getContext("2d", { willReadFrequently: true, alpha: false });
const scenes = { sphere: sphereMesh(), assembly: assemblyMesh() };
let mesh = scenes.sphere, connected = false, connecting = false, rendering = false, rerender = false;
let inputRevision = 0, frameIndex = 0, lastVerified = null, importSequence = 0;
let connectionAttempt = 0;
let platform = pendingPlatformState();

function status(text, error = false) {
  el("frame-status").textContent = text;
  el("frame-status").dataset.state = error ? "error" : "normal";
}
function buttons() {
  el("connect-native").disabled = !platform.supported || connected || connecting;
  el("disconnect-native").disabled = !connected && !connecting;
  el("render-frame").disabled = !platform.supported || !connected || rendering;
  el("export-frame").disabled = !lastVerified || rendering;
  el("export-receipt").disabled = !lastVerified || rendering;
}
function applyPlatformUi() {
  const notice = el("platform-notice");
  const setupGuide = el("setup-guide");
  if (!connected) {
    el("device-status").textContent = platform.pillText;
    el("device-status").dataset.state = platform.deviceState;
  }
  const showNotice = platform.status === "unsupported-android" || platform.status === "unsupported-os" || platform.status === "detection-failed";
  if (notice) {
    notice.hidden = !showNotice;
    notice.textContent = showNotice ? platform.statusText : "";
    notice.dataset.state = platform.status;
  }
  if (setupGuide) {
    setupGuide.hidden = platform.status !== "pending" && !platform.offerInstall;
  }
  buttons();
}
function clearEvidence() {
  lastVerified = null;
  el("native-report").textContent = "No verified native frame.";
  el("frame-label").textContent = "No current frame";
  el("hash-label").textContent = "—";
  el("samples-label").textContent = "—";
  canvas.hidden = true;
  el("empty-state").hidden = false;
  buttons();
}
const connection = new NativeDeviceConnection(browser.runtime, reason => {
  connected = false; rerender = false; inputRevision++;
  if (platform.supported) {
    el("device-status").textContent = "Device disconnected";
    el("device-status").dataset.state = "disconnected";
  } else {
    applyPlatformUi();
  }
  el("backend-label").textContent = "Awaiting device";
  clearEvidence();
  status(`Renderer disconnected. ${reason}`, reason !== "Disconnected");
});

function refreshMesh() {
  el("vertices").textContent = mesh.positions.length.toLocaleString();
  el("triangles").textContent = mesh.triangles.length.toLocaleString();
}
function currentJob() {
  const radians = Math.PI / 180;
  return {
    width: Number(el("resolution").value), height: Number(el("resolution").value), mesh,
    camera: { yaw: Number(el("yaw").value) * radians, pitch: Number(el("pitch").value) * radians, distance: Number(el("distance").value) },
    frame: frameIndex++,
  };
}
async function renderView() {
  if (!platform.supported || !connected) return;
  if (rendering) { rerender = true; return; }
  rendering = true; rerender = false;
  const revision = inputRevision;
  clearEvidence(); buttons();
  el("render-overlay").hidden = false;
  status("Rendering this view with the local ARE CPU engine…");
  try {
    const result = await connection.render(currentJob());
    if (!connected || revision !== inputRevision) return;
    canvas.width = result.frame.width; canvas.height = result.frame.height;
    context.putImageData(new ImageData(result.rgba, result.frame.width, result.frame.height), 0, 0);
    const canvasBytes = context.getImageData(0, 0, canvas.width, canvas.height).data;
    const canvasSha256 = await sha256(canvasBytes);
    if (!connected || revision !== inputRevision) return;
    if (canvasSha256 !== result.frame.rgba_sha256) throw new Error("CANVAS_PIXEL_MISMATCH");
    lastVerified = {
      schema: "are.firefox-render-view.v1",
      addon_version: browser.runtime.getManifest().version,
      request: result.request,
      response: result.response,
      verification: {
        rgba_transport_sha256: result.frame.rgba_sha256,
        canvas_sha256: canvasSha256,
        canvas_byte_length: canvasBytes.length,
        canvas_matches_native: true,
        source_identity_stable: true,
      },
      scope: "Local companion response and actual canvas readback. The companion build receipt is the source/binary trust anchor; this is not remote attestation, AMO approval or a WebGPU driver certification.",
    };
    el("native-report").textContent = JSON.stringify(lastVerified, null, 2);
    el("frame-label").textContent = `Frame ${result.frame.frame_index} · ${canvas.width} × ${canvas.height}`;
    el("hash-label").textContent = result.frame.rgba_sha256;
    const count = result.receipt.shaded_samples ?? result.receipt.native?.shaded_samples;
    el("samples-label").textContent = Number.isSafeInteger(count) ? count.toLocaleString() : "See receipt";
    canvas.hidden = false; el("empty-state").hidden = true;
    status("Native frame received. Every displayed RGBA byte matches the returned ARE frame.");
  } catch (error) {
    clearEvidence();
    status(`Render unavailable: ${String(error.message).slice(0, 240)}. Check the companion and model limits.`, true);
  } finally {
    rendering = false;
    el("render-overlay").hidden = true;
    buttons();
    if (rerender && connected && platform.supported) { rerender = false; void renderView(); }
  }
}

el("connect-native").addEventListener("click", async () => {
  if (!platform.supported) {
    applyPlatformUi();
    status(platform.statusText, platform.status === "detection-failed");
    return;
  }
  if (connected || connecting) return;
  connecting = true;
  const attempt = ++connectionAttempt;
  // The permission request is initiated directly in the user gesture.
  let permission;
  try { permission = browser.permissions.request({ permissions: ["nativeMessaging"] }); }
  catch (error) { connecting = false; buttons(); status(`Native messaging is unavailable: ${error.message}`, true); return; }
  buttons();
  try {
    const granted = await permission;
    if (attempt !== connectionAttempt) return;
    if (!granted) {
      connected = false; clearEvidence();
      el("device-status").textContent = "Permission required";
      el("device-status").dataset.state = "error";
      status('Native program permission was not granted. To connect, click “Connect & allow local rendering” again and select “Allow” in Firefox.', true);
      return;
    }
    const device = await connection.connect();
    if (attempt !== connectionAttempt) return;
    connected = true;
    el("device-status").textContent = "ARE CPU device connected";
    el("device-status").dataset.state = "connected";
    el("backend-label").textContent = "ARE · native C++ / CPU";
    el("backend-label").title = device.binary_sha256;
    buttons();
    await renderView();
  } catch (error) {
    if (attempt !== connectionAttempt) return;
    connected = false; clearEvidence();
    el("device-status").textContent = "Companion unavailable";
    el("device-status").dataset.state = "error";
    status(`Could not connect: ${String(error.message).slice(0, 240)}. Build and register the Linux desktop companion, then retry.`, true);
    buttons();
  } finally {
    if (attempt === connectionAttempt) { connecting = false; buttons(); }
  }
});
el("disconnect-native").addEventListener("click", () => { connectionAttempt++; connecting = false; connection.disconnect(); });
el("render-frame").addEventListener("click", () => { inputRevision++; void renderView(); });

function changed() {
  inputRevision++; clearEvidence();
  el("yaw-value").textContent = `${el("yaw").value}°`;
  el("pitch-value").textContent = `${el("pitch").value}°`;
  el("distance-value").textContent = Number(el("distance").value).toFixed(1);
  if (!platform.supported) status(platform.statusText, platform.status === "detection-failed");
  else if (connected) void renderView();
  else status("View ready. Connect the local Linux companion to calculate its pixels.");
}
for (const name of ["yaw", "pitch", "distance"]) el(name).addEventListener("input", changed);
el("resolution").addEventListener("change", changed);
el("scene").addEventListener("change", () => {
  importSequence++;
  mesh = scenes[el("scene").value];
  el("model-title").textContent = el("scene").selectedOptions[0].textContent;
  refreshMesh(); changed();
});
el("obj-file").addEventListener("change", async event => {
  const sequence = ++importSequence;
  const file = event.target.files[0];
  if (!file) return;
  try {
    if (file.size > MAX_OBJ_BYTES) throw new Error("OBJ files are limited to 256 KiB.");
    const imported = parseOBJ(await file.text());
    if (sequence !== importSequence) return;
    scenes.imported = imported; mesh = imported;
    const option = el("scene").querySelector('[value="imported"]');
    option.disabled = false; option.textContent = file.name.slice(0, 100);
    el("scene").value = "imported"; el("model-title").textContent = option.textContent;
    refreshMesh(); changed();
  } catch (error) {
    if (sequence === importSequence) {
      inputRevision++; rerender = false; clearEvidence();
      status(`Model was not loaded: ${error.message}`, true);
    }
  } finally { event.target.value = ""; }
});

function download(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a"); link.href = url; link.download = filename;
  document.body.appendChild(link); link.click(); link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
el("export-frame").addEventListener("click", () => {
  if (!lastVerified || rendering) return;
  const record = lastVerified;
  canvas.toBlob(blob => {
    if (blob && lastVerified === record && !rendering) download(blob, `are-native-frame-${record.response.frame.frame_index}.png`);
  }, "image/png");
});
el("export-receipt").addEventListener("click", () => {
  if (!lastVerified || rendering) return;
  download(new Blob([JSON.stringify(lastVerified, null, 2) + "\n"], { type: "application/json" }), "are-native-render-evidence.json");
});
window.addEventListener("pagehide", () => connection.disconnect());
refreshMesh();
clearEvidence();
applyPlatformUi();
status(platform.statusText);
resolveNativePlatform(browser.runtime).then(resolved => {
  platform = resolved;
  applyPlatformUi();
  if (!platform.supported) status(platform.statusText, platform.status === "detection-failed");
  else if (!connected) status(platform.statusText);
}).finally(() => {
  el("version").textContent = `v${browser.runtime.getManifest().version}`;
});
