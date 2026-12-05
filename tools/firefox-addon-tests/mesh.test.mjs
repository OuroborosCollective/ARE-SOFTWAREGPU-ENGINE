import test from "node:test";
import assert from "node:assert/strict";
import { sphereMesh, assemblyMesh, parseOBJ, normalizeMesh, MAX_OBJ_BYTES } from "../../clients/firefox-addon/mesh.mjs";

test("demo meshes are bounded repeatable 3D geometry with indexed faces", () => {
  for (const factory of [sphereMesh, assemblyMesh]) {
    const mesh = factory();
    assert.deepEqual(mesh, factory());
    assert(mesh.positions.length > 8);
    assert(mesh.triangles.length > 12);
    assert(mesh.positions.every(p => p.every(x => Number.isFinite(x) && Math.abs(x) <= 1)));
    assert(mesh.positions.some(p => p[2] < -.25) && mesh.positions.some(p => p[2] > .25));
    assert.equal(mesh.colors.length, mesh.positions.length);
  }
});

test("OBJ parses negative indices and normal/texture index syntax without loading dependencies", () => {
  const mesh = parseOBJ("mtllib ../../private.mtl\nv -2 0 0\nv 2 0 0\nv 0 2 1\nvt 0 0\nvn 0 1 0\nf -3/1/1 -2//1 -1\n");
  assert.deepEqual(mesh.triangles, [[0, 1, 2]]);
  assert.deepEqual(mesh.positions, [[-1,-.5,-.25],[1,-.5,-.25],[0,.5,.25]]);
});

test("nearby large OBJ coordinates preserve centered bounds and valid generated colors", () => {
  // Generated numeric fixture: adjacent representable Y values lose their midpoint.
  const low = 65536, high = 65536.00000000001, span = high - low;
  const mesh = parseOBJ(`v 0 ${low} 0\nv ${span / 2} ${low} 0\nv 0 ${high} ${span / 4}\nf 1 2 3\n`);
  const atOrigin = normalizeMesh({positions:[[0,0,0],[span / 2,0,0],[0,span,span / 4]],triangles:[[0,1,2]]});
  assert.deepEqual(mesh.positions, [[-.5,-1,-.25],[.5,-1,-.25],[-.5,1,.25]]);
  assert.deepEqual(mesh, atOrigin);
  assert(mesh.positions.every(p => p.every(x => Number.isFinite(x) && Math.abs(x) <= 1)));
  assert(mesh.colors.every(c => c.every(x => Number.isFinite(x) && x >= 0 && x <= 1)));
});

test("OBJ rejects malformed, nonfinite, unavailable, oversized and unsupported geometry", () => {
  const prefix = "v 0 0 0\nv 1 0 0\nv 0 1 0\n";
  for (const face of ["f 0 2 3", "f 1 2 4", "f -4 2 3", "f 1 2 3 1", "f 1x 2 3", "f 1/0 2 3", "f 1 2", "curv 1 2 3"]) {
    assert.throws(() => parseOBJ(prefix + face));
  }
  for (const coordinate of ["NaN", "Infinity", "1e999", "1000001", "0x10"]) {
    assert.throws(() => parseOBJ(`v ${coordinate} 0 0\nv 1 0 0\nv 0 1 0\nf 1 2 3`));
  }
  assert.throws(() => parseOBJ("#".repeat(MAX_OBJ_BYTES + 1)), /256 KiB/);
  assert.throws(() => normalizeMesh({positions:[[0,0,0],[0,0,0],[0,0,0]],triangles:[[0,1,2]]}), /extent/);
});

test("invalid vertex colors and missing indices cannot cross the mesh boundary", () => {
  const mesh = {positions:[[0,0,0],[1,0,0],[0,1,0]],triangles:[[0,1,2]]};
  assert.throws(() => normalizeMesh({...mesh, colors:[[1,0,0]]}), /colors/);
  assert.throws(() => normalizeMesh({...mesh, colors:[[1,0,0],[0,1,0],[0,0,2]]}), /colors/);
  assert.throws(() => normalizeMesh({...mesh, triangles:[[0,1,true]]}), /triangle/);
});
