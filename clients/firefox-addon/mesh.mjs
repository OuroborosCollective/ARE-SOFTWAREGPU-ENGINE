// Geometry preparation only. Pixels are produced by the separately installed ARE host.
export const MAX_VERTICES = 4096;
export const MAX_TRIANGLES = 8192;
export const MAX_OBJ_BYTES = 256 * 1024;

export function normalizeMesh(mesh) {
  if (!mesh || !Array.isArray(mesh.positions) || !Array.isArray(mesh.triangles) ||
      mesh.positions.length < 3 || mesh.positions.length > MAX_VERTICES ||
      mesh.triangles.length < 1 || mesh.triangles.length > MAX_TRIANGLES) {
    throw new Error("Mesh must contain 3–4,096 vertices and 1–8,192 triangles.");
  }
  const low = [Infinity, Infinity, Infinity], high = [-Infinity, -Infinity, -Infinity];
  for (const point of mesh.positions) {
    if (!Array.isArray(point) || point.length !== 3 || point.some(x => typeof x !== "number" || !Number.isFinite(x) || Math.abs(x) > 1e6)) {
      throw new Error("Vertex positions must be finite XYZ coordinates within ±1,000,000.");
    }
    for (let i = 0; i < 3; i++) { low[i] = Math.min(low[i], point[i]); high[i] = Math.max(high[i], point[i]); }
  }
  for (const face of mesh.triangles) {
    if (!Array.isArray(face) || face.length !== 3 || face.some(i => !Number.isInteger(i) || i < 0 || i >= mesh.positions.length)) {
      throw new Error("Every triangle must reference three existing vertices.");
    }
  }
  const span = Math.max(...high.map((x, i) => x - low[i]));
  if (!(span > 1e-12)) throw new Error("The model has no measurable extent.");
  // Subtract the lower bound first: a rounded midpoint can equal an endpoint.
  const positions = mesh.positions.map(p => p.map((x, i) => 2 * ((x - low[i]) / span) - ((high[i] - low[i]) / span)));
  let colors;
  if (mesh.colors !== undefined) {
    if (!Array.isArray(mesh.colors) || mesh.colors.length !== positions.length ||
        mesh.colors.some(c => !Array.isArray(c) || c.length !== 3 || c.some(x => typeof x !== "number" || !Number.isFinite(x) || x < 0 || x > 1))) {
      throw new Error("Vertex colors must contain one RGB triple in [0, 1] per vertex.");
    }
    colors = mesh.colors.map(c => [...c]);
  } else {
    colors = positions.map(p => [0.20 + 0.25 * (p[1] + 1) / 2, 0.48 + 0.30 * (p[1] + 1) / 2, 0.72 + 0.20 * (p[1] + 1) / 2]);
  }
  return { positions, triangles: mesh.triangles.map(t => [...t]), colors };
}

// Deliberately bounded OBJ subset: positions + triangular faces only. No path/MTL/network reads.
export function parseOBJ(text) {
  if (typeof text !== "string" || new TextEncoder().encode(text).byteLength > MAX_OBJ_BYTES) {
    throw new Error("OBJ files are limited to 256 KiB.");
  }
  const positions = [], triangles = [];
  for (const [lineNumber, raw] of text.split(/\r?\n/).entries()) {
    const line = raw.split("#", 1)[0].trim();
    if (!line) continue;
    const [kind, ...parts] = line.split(/\s+/);
    if (kind === "v") {
      if (parts.length !== 3 || parts.some(p => !/^[+-]?(?:\d+\.?\d*|\.\d+)(?:[eE][+-]?\d+)?$/.test(p))) {
        throw new Error(`Line ${lineNumber + 1}: expected three numeric vertex coordinates.`);
      }
      positions.push(parts.map(Number));
      if (positions.length > MAX_VERTICES) throw new Error("OBJ exceeds 4,096 vertices.");
    } else if (kind === "f") {
      if (parts.length !== 3) throw new Error(`Line ${lineNumber + 1}: triangulate faces before importing.`);
      const face = parts.map(p => {
        if (!/^-?[1-9]\d*(?:\/(?:-?[1-9]\d*)?(?:\/-?[1-9]\d*)?)?$/.test(p)) {
          throw new Error(`Line ${lineNumber + 1}: invalid OBJ face index.`);
        }
        const index = Number(p.split("/")[0]);
        return index > 0 ? index - 1 : positions.length + index;
      });
      if (face.some(i => !Number.isSafeInteger(i) || i < 0 || i >= positions.length)) {
        throw new Error(`Line ${lineNumber + 1}: face references an unavailable vertex.`);
      }
      triangles.push(face);
      if (triangles.length > MAX_TRIANGLES) throw new Error("OBJ exceeds 8,192 triangles.");
    } else if (!["vn", "vt", "o", "g", "s", "mtllib", "usemtl"].includes(kind)) {
      throw new Error(`Line ${lineNumber + 1}: unsupported OBJ record '${kind}'.`);
    }
  }
  return normalizeMesh({ positions, triangles });
}

export function sphereMesh() {
  const positions = [], colors = [], triangles = [];
  const rings = 20, segments = 32;
  for (let y = 0; y <= rings; y++) {
    const latitude = Math.PI * y / rings;
    for (let x = 0; x < segments; x++) {
      const longitude = 2 * Math.PI * x / segments;
      const radial = 1 + 0.10 * Math.sin(5 * longitude) * Math.sin(latitude) ** 2;
      positions.push([radial * Math.sin(latitude) * Math.cos(longitude), Math.cos(latitude), radial * Math.sin(latitude) * Math.sin(longitude)]);
      const band = (x % 8) / 7;
      colors.push([0.15 + 0.15 * band, 0.48 + 0.26 * (1 - y / rings), 0.72 + 0.18 * band]);
    }
  }
  for (let y = 0; y < rings; y++) for (let x = 0; x < segments; x++) {
    const a = y * segments + x, b = y * segments + (x + 1) % segments;
    const c = (y + 1) * segments + x, d = (y + 1) * segments + (x + 1) % segments;
    if (y > 0) triangles.push([a, b, c]);
    if (y < rings - 1) triangles.push([b, d, c]);
  }
  return normalizeMesh({ positions, triangles, colors });
}

export function assemblyMesh() {
  const positions = [], triangles = [], colors = [];
  function box(center, size, color) {
    const start = positions.length;
    for (const p of [[-1,-1,-1],[1,-1,-1],[1,1,-1],[-1,1,-1],[-1,-1,1],[1,-1,1],[1,1,1],[-1,1,1]]) {
      positions.push(p.map((x, i) => center[i] + x * size[i] / 2)); colors.push([...color]);
    }
    for (const f of [[0,2,1],[0,3,2],[4,5,6],[4,6,7],[0,1,5],[0,5,4],[3,7,6],[3,6,2],[0,4,7],[0,7,3],[1,2,6],[1,6,5]]) triangles.push(f.map(i => start + i));
  }
  box([0,-0.85,0], [2.4,.15,1.8], [.25,.32,.42]);
  for (const x of [-.85,.85]) for (const z of [-.55,.55]) box([x,-.15,z],[.16,1.3,.16],[.27,.68,.77]);
  box([0,.55,0],[2.25,.18,1.65],[.38,.75,.83]);
  box([-.42,-.45,.1],[.55,.65,.65],[.95,.58,.23]);
  box([.42,-.50,-.1],[.55,.55,.65],[.73,.34,.43]);
  box([0,.90,0],[.55,.5,.55],[.94,.76,.35]);
  return normalizeMesh({ positions, triangles, colors });
}
