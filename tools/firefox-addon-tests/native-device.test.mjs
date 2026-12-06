import test from "node:test";
import assert from "node:assert/strict";
import {
  SCHEMA, sha256, checkedDevice, checkedEnvelope, makeRenderRequest, verifyNativeFrame,
  NativeDeviceConnection, pendingPlatformState, classifyNativePlatform, resolveNativePlatform,
} from "../../clients/firefox-addon/native-device.mjs";

// Synthetic protocol fixtures: these tests do not claim a native render occurred.
async function fixture() {
  const device = { kind:"cpu-software", backend:"are-native-cpp", binary_sha256:"a".repeat(64),
    source_sha:"b".repeat(40), source_dirty:true, source_files_sha256:{"native/raster/core.hpp":"c".repeat(64)},
    build_receipt_sha256:"e".repeat(64),dependencies_sha256:"f".repeat(64),
    supports_vulkan_icd:false, supports_webgpu_adapter:false };
  const job = { width:2, height:1, frame:3, camera:{yaw:0,pitch:0,distance:3.5},
    mesh:{positions:[[0,0,0],[1,0,0],[0,1,0]],triangles:[[0,1,2]]} };
  const request = makeRenderRequest(7, job);
  const rgba = new Uint8Array([0,24,64,255,255,64,24,255]);
  const receipt = {schema:"are.firefox-native-render.v1", binary_sha256:device.binary_sha256, source_sha:device.source_sha,
    source_dirty:true, source_files_sha256:device.source_files_sha256, candidate_samples:4,covered_samples:2,shaded_samples:2,
    build_receipt_sha256:device.build_receipt_sha256,dependencies_sha256:device.dependencies_sha256,
    protocol:"are.driver-adapter-render.v1",native_draw_calls:1,python_fragment_calls:0,rgba_bytes:8};
  const frame = {width:2,height:1,frame_index:3,rgba_base64:Buffer.from(rgba).toString("base64"),rgba_sha256:await sha256(rgba),
    depth_sha256:"d".repeat(64),request_sha256:await sha256(new TextEncoder().encode(request.payload))};
  receipt.rgba_sha256=frame.rgba_sha256; receipt.depth_sha256=frame.depth_sha256;
  return {request,device,rgba,response:{schema:SCHEMA,id:7,ok:true,device:{...device},frame,receipt}};
}

test("synthetic response integrity checks accept only the bound request and RGBA bytes", async () => {
  const f = await fixture();
  const result = await verifyNativeFrame(f.response, f.request, f.device);
  assert.deepEqual([...result.rgba], [...f.rgba]);
});

test("source identity cannot be absent, malformed, or substituted", async () => {
  for (const key of ["source_sha","source_dirty","source_files_sha256","binary_sha256","build_receipt_sha256","dependencies_sha256"]) {
    const f = await fixture(); const invalid = {...f.device}; delete invalid[key];
    assert.throws(() => checkedDevice(invalid));
  }
  const f = await fixture();
  f.response.receipt.source_files_sha256 = {"native/raster/core.hpp":"0".repeat(64)};
  await assert.rejects(verifyNativeFrame(f.response,f.request,f.device), /SOURCE_FILES_CHANGED/);
});

for (const [field, error] of [["binary_sha256", /MISSING_NATIVE_BINARY_IDENTITY/],
                            ["source_sha", /MISSING_SOURCE_IDENTITY/]]) {
  test(`synthetic ${field} rejects arrays that coerce to valid digest strings`, async () => {
    const {device} = await fixture();
    assert.equal(checkedDevice(device), device);
    for (const value of [[device[field]], [[device[field]]]]) {
      assert.equal(String(value), device[field]);
      assert.throws(() => checkedDevice({...device, [field]:value}), error, field);
    }
  });
}

test("wrong IDs, job hashes, image hashes, dimensions and native identities are rejected", async () => {
  const mutations = [
    r => {r.id++;}, r => {r.frame.frame_index++;}, r => {r.frame.width=256;},
    r => {r.frame.request_sha256="0".repeat(64);}, r => {r.frame.rgba_sha256="0".repeat(64);},
    r => {r.device.binary_sha256="0".repeat(64);}, r => {r.receipt.binary_sha256="0".repeat(64);},
    r => {r.device.source_sha="0".repeat(40);}, r => {r.receipt.source_sha="0".repeat(40);},
    r => {r.receipt.shaded_samples=100;}, r => {r.receipt.covered_samples=-1;},
    r => {r.receipt.schema="pretend";}, r => {r.device.supports_webgpu_adapter=true;},
    r => {r.receipt.native_draw_calls=0;},r => {r.receipt.python_fragment_calls=1;},
    r => {r.receipt.protocol="pretend";},r => {r.receipt.rgba_bytes=0;},
    r => {r.receipt.rgba_sha256="0".repeat(64);},r => {r.receipt.depth_sha256="0".repeat(64);},
    r => {r.device.build_receipt_sha256="0".repeat(64);},r => {r.receipt.dependencies_sha256="0".repeat(64);},
    r => {r.frame.rgba_base64="AAAA";}, r => {r.ok=false;r.error={code:"NATIVE_DRAW_REJECTED"};},
  ];
  for (const mutate of mutations) {
    const f = await fixture(); mutate(f.response);
    await assert.rejects(verifyNativeFrame(f.response,f.request,f.device));
  }
});

test("transparent and noncanonical base64 cannot be marked canvas-verifiable", async () => {
  const f=await fixture(); const rgba=Uint8Array.from(f.rgba); rgba[3]=0;
  f.response.frame.rgba_base64=Buffer.from(rgba).toString("base64");
  f.response.frame.rgba_sha256=await sha256(rgba);
  f.response.receipt.rgba_sha256=f.response.frame.rgba_sha256;
  await assert.rejects(verifyNativeFrame(f.response,f.request,f.device),/NONOPAQUE/);
  const other=await fixture(); other.response.frame.rgba_base64 += "\n";
  await assert.rejects(verifyNativeFrame(other.response,other.request,other.device),/INVALID_RGBA/);
});

test("requests preserve exact payload bytes and refuse nonfinite or overbudget data", async () => {
  const f=await fixture();
  assert.equal(f.request.payload,JSON.stringify(JSON.parse(f.request.payload)));
  assert.throws(() => makeRenderRequest(0, {}), /INVALID_REQUEST_ID/);
  assert.throws(() => makeRenderRequest(1, {x:Infinity}), /NONFINITE/);
  assert.throws(() => makeRenderRequest(1, {x:"a".repeat(512*1024)}), /TOO_LARGE/);
  assert.throws(() => checkedEnvelope({schema:SCHEMA,id:1,ok:"true"},1), /ENVELOPE/);
});

// Transport doubles below exercise connection state and promise ordering only. Native browser/process
// integration is covered separately by firefox_native_runtime.py.
function transportDouble() {
  const messages = [], disconnects = [];
  return { sent:[], onMessage:{addListener:fn=>messages.push(fn)}, onDisconnect:{addListener:fn=>disconnects.push(fn)},
    postMessage(message){this.sent.push(message);}, disconnect(){},
    receive(message){for(const fn of messages) fn(message);}, close(){for(const fn of disconnects) fn();} };
}
test("a synthetic describe with a coerced identity never establishes a connection", async () => {
  for (const field of ["binary_sha256", "source_sha"]) {
    const f = await fixture(), port = transportDouble();
    const connection = new NativeDeviceConnection({connectNative:()=>port});
    const ready = connection.connect();
    port.receive({schema:SCHEMA,id:port.sent[0].id,ok:true,device:{...f.device,[field]:[f.device[field]]}});
    await assert.rejects(ready, /MISSING_(NATIVE_BINARY|SOURCE)_IDENTITY/);
    assert.equal(connection.port, null); assert.equal(connection.device, null);
  }
});
test("a describe reply followed by disconnect cannot resurrect a dead device", async () => {
  const f=await fixture(), port=transportDouble();
  const connection=new NativeDeviceConnection({connectNative:()=>port});
  const ready=connection.connect();
  port.receive({schema:SCHEMA,id:port.sent[0].id,ok:true,device:f.device});
  port.close();
  await assert.rejects(ready,/CONNECTION_CHANGED/);
  assert.equal(connection.port,null); assert.equal(connection.device,null);
});
test("an obsolete frame verification cannot disconnect a newly connected device", async () => {
  const f=await fixture(), oldPort=transportDouble(), newPort=transportDouble();
  let calls=0;
  const connection=new NativeDeviceConnection({connectNative:()=>++calls===1?oldPort:newPort});
  const oldReady=connection.connect(); oldPort.receive({schema:SCHEMA,id:oldPort.sent[0].id,ok:true,device:f.device}); await oldReady;
  const oldFrame=connection.render(JSON.parse(f.request.payload));
  f.response.id=oldPort.sent[1].id; f.response.frame.rgba_sha256="0".repeat(64);
  oldPort.receive(f.response);
  connection.disconnect();
  const newReady=connection.connect(); newPort.receive({schema:SCHEMA,id:newPort.sent[0].id,ok:true,device:f.device}); await newReady;
  await assert.rejects(oldFrame);
  assert.equal(connection.port,newPort); assert.equal(connection.device,f.device);
  connection.disconnect();
});

// Unit tests only (synthetic runtime objects, not Android/desktop Firefox browser execution).
test("unit test: pending platform check disables native setup without claiming Android or success", () => {
  const pending = pendingPlatformState();
  assert.equal(pending.status, "pending");
  assert.equal(pending.supported, false);
  assert.equal(pending.offerInstall, false);
  assert.equal(pending.deviceState, "checking");
  assert.doesNotMatch(pending.statusText, /android|connected|install\/register/i);
});

test("unit test: Android platform is marked unsupported before permission setup and omits install/register", async () => {
  let permissionsRequested = false;
  let connectCalled = false;
  const runtime = {
    async getPlatformInfo() { return { os: "android", arch: "arm" }; },
    connectNative() { connectCalled = true; },
  };
  const state = await resolveNativePlatform(runtime);
  assert.equal(state.status, "unsupported-android");
  assert.equal(state.supported, false);
  assert.equal(state.offerInstall, false);
  assert.equal(state.deviceState, "unsupported");
  assert.match(state.statusText, /Linux desktop companion/i);
  assert.match(state.statusText, /browser diagnostics remain usable/i);
  assert.match(state.statusText, /future ARE browser is a separate/i);
  assert.doesNotMatch(state.statusText, /install\/register/i);
  assert.equal(permissionsRequested, false);
  assert.equal(connectCalled, false);
});

test("unit test: Linux desktop enables native setup while other OSes and failed detection fail closed", async () => {
  const linux = await resolveNativePlatform({ async getPlatformInfo() { return { os: "linux", arch: "x86-64" }; } });
  assert.equal(linux.status, "supported");
  assert.equal(linux.supported, true);
  assert.equal(linux.offerInstall, true);
  assert.equal(linux.deviceState, "disconnected");

  const win = classifyNativePlatform({ os: "win", arch: "x86-64" });
  assert.equal(win.status, "unsupported-os");
  assert.equal(win.supported, false);
  assert.equal(win.offerInstall, false);
  assert.doesNotMatch(win.statusText, /android/i);

  const rejected = await resolveNativePlatform({ async getPlatformInfo() { throw new Error("API blocked"); } });
  assert.equal(rejected.status, "detection-failed");
  assert.equal(rejected.supported, false);
  assert.equal(rejected.offerInstall, false);
  assert.doesNotMatch(rejected.statusText, /android|success|connected|install\/register/i);

  const missingApi = await resolveNativePlatform({});
  assert.equal(missingApi.status, "detection-failed");
  assert.equal(missingApi.supported, false);

  const timedOut = await resolveNativePlatform({ getPlatformInfo: () => new Promise(() => {}) }, 10);
  assert.equal(timedOut.status, "detection-failed");
  assert.equal(timedOut.supported, false);
  assert.match(timedOut.statusText, /PLATFORM_DETECTION_TIMEOUT/);

  const connection = new NativeDeviceConnection({});
  await assert.rejects(connection.connect(), /NATIVE_MESSAGING_UNAVAILABLE/);
  assert.equal(connection.port, null);
  assert.equal(connection.device, null);
});
