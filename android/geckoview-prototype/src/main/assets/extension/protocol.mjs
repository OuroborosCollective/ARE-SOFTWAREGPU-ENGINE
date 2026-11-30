export const BRIDGE_SCHEMA = "are.geckoview-bridge.v1";
export const FRAME_SCHEMA = "are.geckoview-frame.v1";
export const SCENE = "triangle64-v1";
export const GECKOVIEW_VERSION = "161.0.20261118180411";
export const WIDTH = 64;
export const HEIGHT = 64;
export const RGBA_BYTES = WIDTH * HEIGHT * 4;
export const BASE64_LENGTH = 21848;
export const MAX_REQUESTS = 32;

const FRAME_KEYS = [
  "schema", "kind", "request_id", "scene", "width", "height", "rgba_bytes",
  "rgba_sha256", "rgba_base64", "source_sha", "native_source_sha256", "native_abi",
  "native_invocations", "draw_counts", "red_pixels", "native_render_ns",
  "render_on_ui_thread", "geckoview_version",
];
const REJECTION_KEYS = [
  "schema", "kind", "request_id", "error", "native_invocations", "source_sha",
];

function requireValue(condition, message) {
  if (!condition) throw new Error(message);
}

export function exactKeys(value, keys) {
  requireValue(value !== null && typeof value === "object" && !Array.isArray(value), "Object required");
  const prototype = Object.getPrototypeOf(value);
  requireValue(prototype === Object.prototype || prototype === null, "Plain object required");
  const actual = Reflect.ownKeys(value);
  requireValue(actual.length === keys.length && actual.every(key => keys.includes(key)), "Unexpected fields");
}

function integer(value, minimum, maximum) {
  requireValue(Number.isSafeInteger(value) && value >= minimum && value <= maximum, "Integer outside bounds");
}

function hash(value, length) {
  requireValue(typeof value === "string" && value.length === length && /^[0-9a-f]+$/.test(value), "Invalid digest");
}

export function requestSequence(id) {
  requireValue(typeof id === "string" && id.length <= 32 && /^(render|reject)-[1-9][0-9]*$/.test(id), "Invalid request ID");
  const sequence = Number(id.slice(id.indexOf("-") + 1));
  integer(sequence, 1, MAX_REQUESTS);
  return sequence;
}

export function isExtensionSender(sender, extensionId, expectedUrl) {
  return sender !== null && typeof sender === "object"
    && sender.id === extensionId && sender.url === expectedUrl;
}

export function validateCommand(value) {
  exactKeys(value, ["schema", "kind", "request_id", "scene"]);
  requireValue(value.schema === BRIDGE_SCHEMA && value.kind === "render-command", "Invalid command schema");
  requestSequence(value.request_id);
  requireValue(value.scene === SCENE || value.scene === "unsupported-scene", "Unknown command scene");
  const prefix = value.scene === SCENE ? "render-" : "reject-";
  requireValue(value.request_id.startsWith(prefix), "Request and scene disagree");
  return value;
}

function base64Shape(value) {
  requireValue(typeof value === "string" && value.length === BASE64_LENGTH, "Invalid base64 size");
  requireValue(/^[A-Za-z0-9+/]{21846}==$/.test(value), "Invalid base64 alphabet or padding");
}

export function validateFrame(value) {
  exactKeys(value, FRAME_KEYS);
  requireValue(value.schema === FRAME_SCHEMA && value.kind === "frame", "Invalid frame schema");
  requestSequence(value.request_id);
  requireValue(value.request_id.startsWith("render-") && value.scene === SCENE, "Invalid frame scene");
  requireValue(value.width === WIDTH && value.height === HEIGHT && value.rgba_bytes === RGBA_BYTES, "Invalid frame dimensions");
  hash(value.rgba_sha256, 64);
  hash(value.source_sha, 40);
  hash(value.native_source_sha256, 64);
  base64Shape(value.rgba_base64);
  requireValue(value.native_abi === "arm64-v8a" || value.native_abi === "x86_64", "Invalid native ABI");
  integer(value.native_invocations, 1, MAX_REQUESTS);
  integer(value.native_render_ns, 1, Number.MAX_SAFE_INTEGER);
  requireValue(value.render_on_ui_thread === false, "Native render ran on UI thread");
  requireValue(value.geckoview_version === GECKOVIEW_VERSION, "Unexpected GeckoView version");
  requireValue(Array.isArray(value.draw_counts) && value.draw_counts.length === 3
    && value.draw_counts[0] === 4096 && value.draw_counts[1] === 2016 && value.draw_counts[2] === 2016,
  "Unexpected native draw counters");
  requireValue(value.red_pixels === 2016, "Unexpected native coverage");
  return value;
}

export function validateRejection(value) {
  exactKeys(value, REJECTION_KEYS);
  requireValue(value.schema === BRIDGE_SCHEMA && value.kind === "rejected"
    && value.error === "UNSUPPORTED_SCENE", "Invalid rejection");
  requestSequence(value.request_id);
  requireValue(value.request_id.startsWith("reject-"), "Invalid rejection request");
  integer(value.native_invocations, 0, MAX_REQUESTS);
  hash(value.source_sha, 40);
  return value;
}

export function decodeRgba(value) {
  // Bound the encoded payload before allocating or decoding it.
  base64Shape(value);
  const binary = atob(value);
  requireValue(binary.length === RGBA_BYTES && btoa(binary) === value, "Noncanonical base64");
  return Uint8ClampedArray.from(binary, character => character.charCodeAt(0));
}

export function verifyTrianglePixels(bytes) {
  requireValue((bytes instanceof Uint8Array || bytes instanceof Uint8ClampedArray)
    && bytes.length === RGBA_BYTES, "Invalid pixel buffer");
  let redPixels = 0;
  // Independent integer coverage oracle; no renderer or expected frame is used here.
  for (let y = 0; y < HEIGHT; y++) {
    for (let x = 0; x < WIDTH; x++) {
      const offset = (y * WIDTH + x) * 4;
      const expectedRed = x + y < 63;
      requireValue(bytes[offset] === (expectedRed ? 255 : 0) && bytes[offset + 1] === 0
        && bytes[offset + 2] === 0 && bytes[offset + 3] === 255, `Pixel mismatch at ${x},${y}`);
      if (expectedRed) redPixels++;
    }
  }
  requireValue(redPixels === 2016, "Coverage oracle mismatch");
  return redPixels;
}

export async function sha256Bytes(bytes) {
  requireValue(bytes instanceof Uint8Array || bytes instanceof Uint8ClampedArray, "Byte array required");
  const digest = await globalThis.crypto.subtle.digest("SHA-256", bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
}

export async function verifyFrame(value) {
  validateFrame(value);
  const pixels = decodeRgba(value.rgba_base64);
  verifyTrianglePixels(pixels);
  const digest = await sha256Bytes(pixels);
  requireValue(digest === value.rgba_sha256, "Native payload digest mismatch");
  return { pixels, digest };
}

export function bridgeError() {
  return { schema: BRIDGE_SCHEMA, kind: "bridge-error", error: "BROWSER_VERIFICATION_FAILED" };
}

// Per-port state. A new diagnostics page creates a new instance after reconnecting.
export class BridgeState {
  constructor() {
    this.sequence = 0;
    this.invocations = 0;
    this.pending = null;
    this.source = null;
    this.nativeSource = null;
    this.abi = null;
  }

  command(value) {
    validateCommand(value);
    requireValue(this.pending === null, "Request already pending");
    const sequence = requestSequence(value.request_id);
    requireValue(sequence === this.sequence + 1, "Request sequence mismatch");
    this.sequence = sequence;
    this.pending = { id: value.request_id, scene: value.scene, result: null };
    return { ...value, kind: "render" };
  }

  result(value) {
    const current = this.pending;
    requireValue(current !== null && current.result === null, "No result expected");
    if (current.scene === SCENE) {
      validateFrame(value);
      requireValue(value.native_invocations === this.invocations + 1, "Unexpected native invocation count");
      requireValue(this.nativeSource === null || value.native_source_sha256 === this.nativeSource,
        "Native source changed");
      requireValue(this.abi === null || value.native_abi === this.abi, "Native ABI changed");
    } else {
      validateRejection(value);
      requireValue(value.native_invocations === this.invocations, "Rejected request invoked native renderer");
    }
    requireValue(value.request_id === current.id, "Result request mismatch");
    requireValue(this.source === null || value.source_sha === this.source, "Source revision changed");
    current.result = value;
    return value;
  }

  acknowledge(value) {
    const current = this.pending;
    requireValue(current !== null && current.result !== null, "No acknowledgement expected");
    const result = current.result;
    if (current.scene === SCENE) {
      exactKeys(value, ["schema", "kind", "request_id", "browser_rgba_sha256", "canvas_rgba_sha256"]);
      requireValue(value.kind === "frame-ack" && value.browser_rgba_sha256 === result.rgba_sha256
        && value.canvas_rgba_sha256 === result.rgba_sha256, "Browser or canvas digest mismatch");
    } else {
      exactKeys(value, ["schema", "kind", "request_id", "error"]);
      requireValue(value.kind === "rejection-ack" && value.error === "UNSUPPORTED_SCENE", "Invalid rejection acknowledgement");
    }
    requireValue(value.schema === BRIDGE_SCHEMA && value.request_id === current.id, "Acknowledgement request mismatch");
    this.invocations = result.native_invocations;
    this.source = result.source_sha;
    if (current.scene === SCENE) {
      this.nativeSource = result.native_source_sha256;
      this.abi = result.native_abi;
    }
    this.pending = null;
    return value;
  }
}
