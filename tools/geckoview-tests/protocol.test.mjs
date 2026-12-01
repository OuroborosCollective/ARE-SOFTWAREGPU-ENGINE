import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import test from "node:test";
import {
  BASE64_LENGTH, BRIDGE_SCHEMA, BridgeState, FRAME_SCHEMA, GECKOVIEW_VERSION,
  RGBA_BYTES, SCENE, bridgeError, decodeRgba, exactKeys, isExtensionSender,
  requestSequence, validateCommand, validateFrame, validateRejection,
  verifyFrame, verifyTrianglePixels,
} from "../../android/geckoview-prototype/src/main/assets/extension/protocol.mjs";

// Synthetic protocol fixtures only. These tests make no GeckoView/JNI/Canvas runtime claim.
const EXPECTED_HASH = "4b0b968560730b1a283a0f00946021da727ec963a7311ca120422424a841e91a";
function fixturePixels() {
  const pixels = new Uint8Array(RGBA_BYTES);
  for (let row = 0; row < 64; row++) {
    const redEnd = 63 - row;
    for (let column = 0; column < 64; column++) {
      const offset = 4 * (64 * row + column);
      pixels[offset] = column < redEnd ? 255 : 0;
      pixels[offset + 3] = 255;
    }
  }
  return pixels;
}
function frame(overrides = {}) {
  return {
    schema: FRAME_SCHEMA, kind: "frame", request_id: "render-1", scene: SCENE,
    width: 64, height: 64, rgba_bytes: RGBA_BYTES, rgba_sha256: EXPECTED_HASH,
    rgba_base64: Buffer.from(fixturePixels()).toString("base64"),
    source_sha: "a".repeat(40), native_source_sha256: "b".repeat(64), native_abi: "x86_64",
    native_invocations: 1, draw_counts: [4096, 2016, 2016], red_pixels: 2016,
    native_render_ns: 123456, render_on_ui_thread: false, geckoview_version: GECKOVIEW_VERSION,
    ...overrides,
  };
}
function command(id = "render-1", scene = SCENE) {
  return { schema: BRIDGE_SCHEMA, kind: "render-command", request_id: id, scene };
}
function ack(id = "render-1", overrides = {}) {
  return { schema: BRIDGE_SCHEMA, kind: "frame-ack", request_id: id,
    browser_rgba_sha256: EXPECTED_HASH, canvas_rgba_sha256: EXPECTED_HASH, ...overrides };
}
function rejection(id = "reject-2", invocations = 1) {
  return { schema: BRIDGE_SCHEMA, kind: "rejected", request_id: id,
    error: "UNSUPPORTED_SCENE", native_invocations: invocations, source_sha: "a".repeat(40) };
}

test("the full 4096-pixel fixture independently matches the known scene digest", async () => {
  const input = frame();
  assert.equal(input.rgba_base64.length, BASE64_LENGTH);
  assert.equal(createHash("sha256").update(fixturePixels()).digest("hex"), EXPECTED_HASH);
  const verified = await verifyFrame(input);
  assert.equal(verified.digest, EXPECTED_HASH);
  assert.equal(verified.pixels.length, RGBA_BYTES);
  assert.equal(verifyTrianglePixels(verified.pixels), 2016);
});

test("all pixel channels and the diagonal boundary are checked, even with a matching payload hash", async () => {
  const offsets = [0, 1, 2, 3, 62 * 4, 63 * 4, 64 * 63 * 4, RGBA_BYTES - 1];
  for (const offset of offsets) {
    const corrupt = fixturePixels();
    corrupt[offset] ^= 1;
    const value = frame({ rgba_base64: Buffer.from(corrupt).toString("base64"),
      rgba_sha256: createHash("sha256").update(corrupt).digest("hex") });
    await assert.rejects(verifyFrame(value), /Pixel mismatch/);
  }
});

test("correct pixels with a wrong declared hash fail", async () => {
  await assert.rejects(verifyFrame(frame({ rgba_sha256: "0".repeat(64) })), /digest mismatch/);
});

test("base64 is bounded before decoding and rejects whitespace, bad padding, and noncanonical pad bits", () => {
  const encoded = frame().rgba_base64;
  for (const input of [null, "", encoded.slice(4), encoded + "AAAA", encoded.replace("A", " "),
    encoded.slice(0, -2) + "AA"]) assert.throws(() => decodeRgba(input));
  const noncanonical = encoded.slice(0, -3) + "x==";
  assert.equal(noncanonical.length, BASE64_LENGTH);
  assert.throws(() => decodeRgba(noncanonical), /Noncanonical/);
});

test("frame metadata is exact and rejects unsafe numbers, mismatched bounds, identity, and counters", () => {
  const invalid = [
    { extra: true }, { schema: BRIDGE_SCHEMA }, { kind: "rejected" }, { scene: "other" },
    { request_id: "reject-1" }, { width: 65 }, { height: 0 }, { rgba_bytes: RGBA_BYTES + 1 },
    { source_sha: "A".repeat(40) }, { native_source_sha256: "z".repeat(64) },
    { native_abi: "armeabi-v7a" }, { native_invocations: 0 }, { native_invocations: 33 },
    { native_render_ns: 0 }, { native_render_ns: Number.MAX_SAFE_INTEGER + 1 },
    { native_render_ns: 0.5 }, { render_on_ui_thread: true }, { render_on_ui_thread: "false" },
    { geckoview_version: "latest" }, { draw_counts: [4096, 2015, 2016] },
    { draw_counts: [4096, 2016, 2016, 0] }, { red_pixels: 2015 },
  ];
  for (const changed of invalid) assert.throws(() => validateFrame(frame(changed)), JSON.stringify(changed));
  const missing = frame(); delete missing.source_sha;
  assert.throws(() => validateFrame(missing));
  assert.doesNotThrow(() => validateFrame(frame({ native_abi: "arm64-v8a" })));
});

test("commands and request IDs are strictly bounded to the two supported protocol paths", () => {
  assert.equal(requestSequence("render-32"), 32);
  for (const id of ["render-0", "render-01", "render-33", "render-1x", "render-1\n", "x-1", "render-" + "9".repeat(40), 1]) {
    assert.throws(() => requestSequence(id));
  }
  assert.doesNotThrow(() => validateCommand(command("reject-1", "unsupported-scene")));
  assert.throws(() => validateCommand(command("reject-1", SCENE)));
  assert.throws(() => validateCommand(command("render-1", "remote-scene")));
  assert.throws(() => validateCommand({ ...command(), rgba_base64: "" }));
  assert.throws(() => exactKeys([], []));
  assert.throws(() => exactKeys(Object.create({ kind: "page-ready" }), ["kind"]));
});

test("the sender requires both the extension ID and exact page URL", () => {
  const id = "are-gecko-prototype@ouroboroscollective.org";
  const url = "moz-extension://local-id/diagnostics.html";
  assert.equal(isExtensionSender({ id, url }, id, url), true);
  for (const sender of [null, {}, { id: "other", url }, { id, url: url + "?x=1" },
    { id, url: url + "#fragment" }, { id, url: "https://example.org/diagnostics.html" }]) {
    assert.equal(isExtensionSender(sender, id, url), false);
  }
});

test("real protocol progression requires matching frame and canvas acknowledgements, then permits replay", () => {
  const state = new BridgeState();
  assert.deepEqual(state.command(command()), { ...command(), kind: "render" });
  assert.throws(() => state.command(command("render-2")), /pending/);
  assert.throws(() => state.acknowledge(ack()), /expected/);
  state.result(frame());
  assert.equal(state.invocations, 0);
  assert.throws(() => state.result(frame()), /expected/);
  assert.throws(() => state.acknowledge(ack("render-2")), /mismatch/);
  assert.throws(() => state.acknowledge(ack("render-1", { canvas_rgba_sha256: "0".repeat(64) })), /digest mismatch/);
  assert.throws(() => state.acknowledge(bridgeError()));
  state.acknowledge(ack());
  assert.equal(state.invocations, 1);
  assert.throws(() => state.command(command()), /sequence/);
  state.command(command("render-2"));
  state.result(frame({ request_id: "render-2", native_invocations: 2 }));
  state.acknowledge(ack("render-2"));
  assert.equal(state.invocations, 2);
});

test("unsupported scene is acknowledged without a native invocation, including before the first render", () => {
  for (const renderFirst of [false, true]) {
    const state = new BridgeState();
    if (renderFirst) { state.command(command()); state.result(frame()); state.acknowledge(ack()); }
    const id = renderFirst ? "reject-2" : "reject-1";
    const invocations = renderFirst ? 1 : 0;
    state.command(command(id, "unsupported-scene"));
    assert.throws(() => state.result(rejection(id, invocations + 1)), /invoked native/);
    const result = rejection(id, invocations);
    validateRejection(result);
    state.result(result);
    state.acknowledge({ schema: BRIDGE_SCHEMA, kind: "rejection-ack", request_id: id, error: "UNSUPPORTED_SCENE" });
    assert.equal(state.invocations, invocations);
  }
});

test("responses cannot cross request, revision, native source, ABI, or invocation boundaries", () => {
  const invalid = [
    { request_id: "render-3" }, { source_sha: "c".repeat(40) },
    { native_source_sha256: "c".repeat(64) }, { native_abi: "arm64-v8a" }, { native_invocations: 1 },
  ];
  for (const changed of invalid) {
    const state = new BridgeState();
    state.command(command()); state.result(frame()); state.acknowledge(ack());
    state.command(command("render-2"));
    assert.throws(() => state.result(frame({ request_id: "render-2", native_invocations: 2, ...changed })));
    assert.equal(state.invocations, 1);
  }
  const freshPort = new BridgeState();
  assert.doesNotThrow(() => freshPort.command(command()));
});
