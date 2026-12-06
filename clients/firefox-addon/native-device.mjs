export const SCHEMA = "are.firefox-native-device.v1";
export const HOST_NAME = "space.arelogic.softwaregpu";
const SHA = /^[0-9a-f]{64}$/;
const encoder = new TextEncoder();
export function pendingPlatformState() {
  return {
    status: "pending",
    supported: false,
    os: null,
    arch: null,
    deviceState: "checking",
    pillText: "Checking platform…",
    statusText: "Checking browser platform compatibility before offering native companion connection.",
    offerInstall: false,
  };
}
export function classifyNativePlatform(info) {
  const os = typeof info?.os === "string" ? info.os.trim().toLowerCase() : "";
  const arch = typeof info?.arch === "string" && info.arch.trim() ? info.arch.trim() : null;
  if (!os) {
    return {
      status: "detection-failed",
      supported: false,
      os: null,
      arch,
      deviceState: "error",
      pillText: "Platform check unavailable",
      statusText: "Could not verify browser platform compatibility. Native companion setup is disabled; browser diagnostics remain usable.",
      offerInstall: false,
    };
  }
  if (os === "android") {
    return {
      status: "unsupported-android",
      supported: false,
      os,
      arch,
      deviceState: "unsupported",
      pillText: "Android unsupported",
      statusText: "Native companion rendering is unavailable on Firefox for Android because standard Android extensions do not support external native messaging. This release requires the Linux desktop companion; browser diagnostics remain usable. The future ARE browser is a separate Android application.",
      offerInstall: false,
    };
  }
  if (os !== "linux") {
    return {
      status: "unsupported-os",
      supported: false,
      os,
      arch,
      deviceState: "unsupported",
      pillText: "Linux desktop required",
      statusText: `Native companion rendering in this release requires the Linux desktop companion (detected platform: ${os}). Browser diagnostics remain usable.`,
      offerInstall: false,
    };
  }
  return {
    status: "supported",
    supported: true,
    os,
    arch,
    deviceState: "disconnected",
    pillText: "Device disconnected",
    statusText: "No renderer has executed in this session.",
    offerInstall: true,
  };
}
export async function resolveNativePlatform(runtime, timeoutMs = 3000) {
  if (typeof runtime?.getPlatformInfo !== "function") {
    return classifyNativePlatform(null);
  }
  let timer = null;
  try {
    const info = await Promise.race([
      Promise.resolve().then(() => runtime.getPlatformInfo()),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error("PLATFORM_DETECTION_TIMEOUT")), Math.max(1, timeoutMs));
      }),
    ]);
    return classifyNativePlatform(info);
  } catch (error) {
    const base = classifyNativePlatform(null);
    const detail = String(error?.message || error || "").slice(0, 120);
    return detail ? { ...base, statusText: `${base.statusText} (${detail})` } : base;
  } finally {
    if (timer !== null) clearTimeout(timer);
  }
}
export async function sha256(bytes) {
  return [...new Uint8Array(await crypto.subtle.digest("SHA-256", bytes))].map(x => x.toString(16).padStart(2, "0")).join("");
}
function require(condition, code) { if (!condition) throw new Error(code); }
export function makeRenderRequest(id, job) {
  require(Number.isInteger(id) && id > 0 && id <= 2147483647, "INVALID_REQUEST_ID");
  const payload = JSON.stringify(job, (_key, value) => {
    if (typeof value === "number" && !Number.isFinite(value)) throw new Error("NONFINITE_REQUEST_VALUE");
    return value;
  });
  const message = { schema: SCHEMA, id, command: "render", payload };
  require(encoder.encode(JSON.stringify(message)).length <= 512 * 1024, "REQUEST_TOO_LARGE");
  return message;
}
export function checkedEnvelope(message, id) {
  require(message && message.schema === SCHEMA && message.id === id && typeof message.ok === "boolean", "INVALID_RESPONSE_ENVELOPE");
  if (!message.ok) throw new Error(String(message.error?.code ?? "NATIVE_REQUEST_FAILED"));
  return message;
}
export function checkedDevice(device) {
  require(device && device.kind === "cpu-software" && device.backend === "are-native-cpp", "UNSUPPORTED_NATIVE_DEVICE");
  require(typeof device.binary_sha256 === "string" && SHA.test(device.binary_sha256), "MISSING_NATIVE_BINARY_IDENTITY");
  require(typeof device.build_receipt_sha256 === "string" && SHA.test(device.build_receipt_sha256) &&
    typeof device.dependencies_sha256 === "string" && SHA.test(device.dependencies_sha256), "MISSING_BUILD_IDENTITY");
  require(device.supports_vulkan_icd === false && device.supports_webgpu_adapter === false, "INVALID_DEVICE_CAPABILITY_CLAIM");
  require(typeof device.source_sha === "string" && /^[0-9a-f]{40}$/.test(device.source_sha) && typeof device.source_dirty === "boolean", "MISSING_SOURCE_IDENTITY");
  require(device.source_files_sha256 && typeof device.source_files_sha256 === "object" && !Array.isArray(device.source_files_sha256) &&
    Object.keys(device.source_files_sha256).length > 0 && Object.values(device.source_files_sha256).every(hash => typeof hash === "string" && SHA.test(hash)), "MISSING_SOURCE_FILE_IDENTITY");
  return device;
}
export async function verifyNativeFrame(message, request, device) {
  checkedEnvelope(message, request.id);
  checkedDevice(message.device);
  require(message.device.binary_sha256 === device.binary_sha256, "NATIVE_DEVICE_CHANGED");
  const job = JSON.parse(request.payload), frame = message.frame, receipt = message.receipt;
  require(frame && frame.width === job.width && frame.height === job.height && frame.frame_index === job.frame, "FRAME_REQUEST_MISMATCH");
  require(Number.isInteger(frame.width) && Number.isInteger(frame.height) && frame.width > 0 && frame.width <= 256 && frame.height > 0 && frame.height <= 256, "INVALID_FRAME_DIMENSIONS");
  require(receipt && receipt.binary_sha256 === device.binary_sha256, "RECEIPT_BINARY_MISMATCH");
  require(receipt.schema === "are.firefox-native-render.v1", "INVALID_RENDER_RECEIPT_SCHEMA");
  require(receipt.protocol === "are.driver-adapter-render.v1" && receipt.native_draw_calls === 1 && receipt.python_fragment_calls === 0, "INVALID_NATIVE_EXECUTION_RECEIPT");
  for (const field of ["build_receipt_sha256", "dependencies_sha256"]) {
    require(receipt[field] === device[field] && message.device[field] === device[field], "BUILD_IDENTITY_CHANGED");
  }
  require([receipt.candidate_samples, receipt.covered_samples, receipt.shaded_samples].every(n => Number.isSafeInteger(n) && n >= 0) &&
    receipt.candidate_samples >= receipt.covered_samples && receipt.covered_samples >= receipt.shaded_samples, "INVALID_NATIVE_COUNTERS");
  require(SHA.test(frame.rgba_sha256) && SHA.test(frame.depth_sha256) && SHA.test(frame.request_sha256), "INVALID_FRAME_DIGEST");
  require(await sha256(encoder.encode(request.payload)) === frame.request_sha256, "REQUEST_DIGEST_MISMATCH");
  const length = frame.width * frame.height * 4;
  require(receipt.rgba_bytes === length && receipt.rgba_sha256 === frame.rgba_sha256 && receipt.depth_sha256 === frame.depth_sha256, "FRAME_RECEIPT_MISMATCH");
  require(typeof frame.rgba_base64 === "string" && frame.rgba_base64.length === 4 * Math.ceil(length / 3) && /^[A-Za-z0-9+/]*={0,2}$/.test(frame.rgba_base64), "INVALID_RGBA_ENCODING");
  let raw;
  try { raw = atob(frame.rgba_base64); } catch { throw new Error("INVALID_RGBA_ENCODING"); }
  require(raw.length === length && btoa(raw) === frame.rgba_base64, "INVALID_RGBA_LENGTH");
  const rgba = Uint8ClampedArray.from(raw, c => c.charCodeAt(0));
  require(await sha256(rgba) === frame.rgba_sha256, "RGBA_DIGEST_MISMATCH");
  for (let i = 3; i < rgba.length; i += 4) require(rgba[i] === 255, "NONOPAQUE_NATIVE_FRAME");
  require(receipt.source_sha === device.source_sha && receipt.source_dirty === device.source_dirty, "SOURCE_IDENTITY_CHANGED");
  for (const identity of [message.device.source_files_sha256, receipt.source_files_sha256]) {
    require(identity && typeof identity === "object" && !Array.isArray(identity) &&
      Object.keys(identity).length === Object.keys(device.source_files_sha256).length &&
      Object.entries(device.source_files_sha256).every(([path, hash]) => identity[path] === hash), "SOURCE_FILES_CHANGED");
  }
  require(message.device.source_sha === device.source_sha && message.device.source_dirty === device.source_dirty, "SOURCE_IDENTITY_CHANGED");
  return { rgba, frame, receipt };
}

export class NativeDeviceConnection {
  constructor(runtime, onDisconnected = () => {}) {
    this.runtime = runtime; this.onDisconnected = onDisconnected;
    this.port = null; this.pending = null; this.nextId = 1; this.device = null; this.generation = 0;
  }
  async connect() {
    if (this.port) throw new Error("DEVICE_ALREADY_CONNECTED");
    if (typeof this.runtime?.connectNative !== "function") throw new Error("NATIVE_MESSAGING_UNAVAILABLE");
    this.port = this.runtime.connectNative(HOST_NAME);
    const currentPort = this.port, generation = ++this.generation;
    currentPort.onMessage.addListener(message => {
      if (this.port !== currentPort || !this.pending) return;
      const pending = this.pending;
      if (message?.id !== pending.id) { this.disconnect("UNEXPECTED_RESPONSE_ID"); return; }
      clearTimeout(pending.timer); this.pending = null;
      try { pending.resolve(checkedEnvelope(message, pending.id)); } catch (error) { pending.reject(error); }
    });
    currentPort.onDisconnect.addListener(() => {
      if (this.port === currentPort) this.disconnect(currentPort.error?.message || "NATIVE_HOST_DISCONNECTED");
    });
    try {
      const reply = await this.request({ schema: SCHEMA, id: this.nextId++, command: "describe" });
      require(this.port === currentPort && this.generation === generation, "CONNECTION_CHANGED_DURING_DESCRIPTION");
      this.device = checkedDevice(reply.device);
      return this.device;
    } catch (error) {
      if (this.port === currentPort && this.generation === generation) this.disconnect(error.message);
      throw error;
    }
  }
  request(message) {
    if (!this.port || this.pending) return Promise.reject(new Error("DEVICE_NOT_READY"));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => this.disconnect("NATIVE_REQUEST_TIMEOUT"), 15000);
      this.pending = { id: message.id, resolve, reject, timer };
      try { this.port.postMessage(message); } catch (error) { this.disconnect(error.message); }
    });
  }
  async render(job) {
    if (!this.device) throw new Error("DEVICE_NOT_CONNECTED");
    const request = makeRenderRequest(this.nextId++, job);
    const port = this.port, device = this.device, generation = this.generation;
    const response = await this.request(request);
    try {
      const verified = await verifyNativeFrame(response, request, device);
      require(this.port === port && this.device === device && this.generation === generation, "CONNECTION_CHANGED_DURING_FRAME");
      return { ...verified, request, device, response };
    }
    catch (error) {
      if (this.port === port && this.generation === generation) this.disconnect(error.message);
      throw error;
    }
  }
  disconnect(reason = "Disconnected") {
    const port = this.port; this.port = null; this.device = null; this.generation++;
    if (this.pending) { clearTimeout(this.pending.timer); this.pending.reject(new Error(reason)); this.pending = null; }
    if (port) { try { port.disconnect(); } catch { /* The browser may already have closed this port. */ } }
    this.onDisconnected(reason);
  }
}
