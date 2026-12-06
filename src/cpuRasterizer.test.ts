import test from "node:test";
import assert from "node:assert/strict";
import {
  buildProceduralMesh,
  DEFAULT_CAMERA,
  Framebuffer,
  isNativeCppAvailable,
  prepareTriangles,
  rasterizePrepared,
  runRenderJob,
} from "./cpuRasterizer.js";

test("tiles and tiles-plan produce byte-identical RGBA8 and Float32 depth", () => {
  const { vertices, faces } = buildProceduralMesh(686, 10, 20);
  const count = vertices.length / 3;
  const yaw = (DEFAULT_CAMERA.yaw_degrees * Math.PI) / 180;
  const pitch = (DEFAULT_CAMERA.pitch_degrees * Math.PI) / 180;
  const cosY = Math.cos(yaw);
  const sinY = Math.sin(yaw);
  const cosP = Math.cos(pitch);
  const sinP = Math.sin(pitch);

  const clipVerts = [];
  for (let i = 0; i < count; i++) {
    const x = vertices[i * 3];
    const y = vertices[i * 3 + 1];
    const z = vertices[i * 3 + 2];
    const rx = cosY * x - sinY * z;
    const rz = sinY * x + cosY * z;
    const ry = cosP * y - sinP * rz;
    const depth = sinP * y + cosP * rz;
    clipVerts.push({
      pos: { x: rx / 1.6, y: ry / 1.6, z: depth, w: 1.0 },
      color: [0.8, 0.7, 0.45] as [number, number, number],
    });
  }
  const prepared = prepareTriangles(clipVerts, faces, 64, 64);

  const fbTiles = new Framebuffer(64, 64);
  fbTiles.clear();
  rasterizePrepared(fbTiles, prepared, "tiles", 32);

  const fbPlan32 = new Framebuffer(64, 64);
  fbPlan32.clear();
  const plan32 = rasterizePrepared(fbPlan32, prepared, "tiles-plan", 32);

  const fbPlan16 = new Framebuffer(64, 64);
  fbPlan16.clear();
  const plan16 = rasterizePrepared(fbPlan16, prepared, "tiles-plan", 16);

  assert.equal(fbTiles.stateSha256(), fbPlan32.stateSha256());
  assert.equal(fbTiles.stateSha256(), fbPlan16.stateSha256());
  assert.equal(plan32?.policy, "batch-first-v1");
  assert.equal(plan16?.tile_size, 16);
});

test("toBmpBytesCandidate matches toBmpBytesReference across aligned and padded widths", () => {
  for (const width of [64, 65, 66, 128]) {
    const fb = new Framebuffer(width, 16);
    fb.clear(17, 42, 99, 255, 1.0);
    fb.colorBuffer[0] = 250;
    fb.colorBuffer[1] = 120;
    fb.colorBuffer[2] = 33;
    const ref = fb.toBmpBytesReference();
    const cand = fb.toBmpBytesCandidate();
    assert.equal(Buffer.compare(ref, cand), 0);
  }
});

test("runRenderJob executes all CPU backends deterministically", () => {
  const prev = process.env.ARE_LEARNING_DB;
  process.env.ARE_LEARNING_DB = "off";
  try {
    const backends = isNativeCppAvailable()
      ? ["tiles", "tiles-plan", "bands", "native-cpp"]
      : ["tiles", "tiles-plan", "bands"];
    for (const backend of backends) {
      const res = runRenderJob({ seed: 686, pixels: 64, backend, repeats: 2 });
      const outcome = res.receipt.outcome as Record<string, unknown>;
      assert.equal(outcome.repeat_byte_identical, true);
      assert.ok(Number(outcome.covered_pixels) > 0);
      assert.ok(res.image_base64.length > 0);
    }
  } finally {
    if (prev === undefined) delete process.env.ARE_LEARNING_DB;
    else process.env.ARE_LEARNING_DB = prev;
  }
});
