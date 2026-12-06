import { buildProceduralMesh } from "./cpuRasterizer.ts";

interface MeshPrimitiveData {
  positions: number[];
  normals: number[];
  indices: number[];
  color: [number, number, number, number];
  metallic: number;
  roughness: number;
  emissive?: [number, number, number];
  name: string;
  parentNode?: number;
  translation?: [number, number, number];
  rotation?: [number, number, number, number];
}

function appendBox(
  pos: number[],
  norm: number[],
  idx: number[],
  cx: number,
  cy: number,
  cz: number,
  sx: number,
  sy: number,
  sz: number
): void {
  const hx = sx / 2;
  const hy = sy / 2;
  const hz = sz / 2;
  const faces: { n: [number, number, number]; corners: [number, number, number][] }[] = [
    {
      n: [0, 0, 1],
      corners: [
        [cx - hx, cy - hy, cz + hz],
        [cx + hx, cy - hy, cz + hz],
        [cx + hx, cy + hy, cz + hz],
        [cx - hx, cy + hy, cz + hz],
      ],
    },
    {
      n: [0, 0, -1],
      corners: [
        [cx + hx, cy - hy, cz - hz],
        [cx - hx, cy - hy, cz - hz],
        [cx - hx, cy + hy, cz - hz],
        [cx + hx, cy + hy, cz - hz],
      ],
    },
    {
      n: [1, 0, 0],
      corners: [
        [cx + hx, cy - hy, cz + hz],
        [cx + hx, cy - hy, cz - hz],
        [cx + hx, cy + hy, cz - hz],
        [cx + hx, cy + hy, cz + hz],
      ],
    },
    {
      n: [-1, 0, 0],
      corners: [
        [cx - hx, cy - hy, cz - hz],
        [cx - hx, cy - hy, cz + hz],
        [cx - hx, cy + hy, cz + hz],
        [cx - hx, cy + hy, cz - hz],
      ],
    },
    {
      n: [0, 1, 0],
      corners: [
        [cx - hx, cy + hy, cz + hz],
        [cx + hx, cy + hy, cz + hz],
        [cx + hx, cy + hy, cz - hz],
        [cx - hx, cy + hy, cz - hz],
      ],
    },
    {
      n: [0, -1, 0],
      corners: [
        [cx - hx, cy - hy, cz - hz],
        [cx + hx, cy - hy, cz - hz],
        [cx + hx, cy - hy, cz + hz],
        [cx - hx, cy - hy, cz + hz],
      ],
    },
  ];

  for (const f of faces) {
    const base = pos.length / 3;
    for (const c of f.corners) {
      pos.push(c[0], c[1], c[2]);
      norm.push(f.n[0], f.n[1], f.n[2]);
    }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
}

function appendCylinder(
  pos: number[],
  norm: number[],
  idx: number[],
  cx: number,
  cy: number,
  cz: number,
  rTop: number,
  rBot: number,
  height: number,
  segments = 14
): void {
  const halfH = height / 2;
  const sideBase = pos.length / 3;
  for (let i = 0; i <= segments; i++) {
    const a = (2 * Math.PI * i) / segments;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    const ny = (rBot - rTop) / height;
    const len = Math.hypot(ca, ny, sa) || 1;
    pos.push(cx + rBot * ca, cy - halfH, cz + rBot * sa);
    norm.push(ca / len, ny / len, sa / len);
    pos.push(cx + rTop * ca, cy + halfH, cz + rTop * sa);
    norm.push(ca / len, ny / len, sa / len);
  }
  for (let i = 0; i < segments; i++) {
    const b0 = sideBase + i * 2;
    const t0 = b0 + 1;
    const b1 = b0 + 2;
    const t1 = b0 + 3;
    idx.push(b0, b1, t1, b0, t1, t0);
  }

  // Top & bottom caps
  const topCenter = pos.length / 3;
  pos.push(cx, cy + halfH, cz);
  norm.push(0, 1, 0);
  for (let i = 0; i <= segments; i++) {
    const a = (2 * Math.PI * i) / segments;
    pos.push(cx + rTop * Math.cos(a), cy + halfH, cz + rTop * Math.sin(a));
    norm.push(0, 1, 0);
  }
  for (let i = 0; i < segments; i++) {
    idx.push(topCenter, topCenter + 1 + i + 1, topCenter + 1 + i);
  }

  const botCenter = pos.length / 3;
  pos.push(cx, cy - halfH, cz);
  norm.push(0, -1, 0);
  for (let i = 0; i <= segments; i++) {
    const a = (2 * Math.PI * i) / segments;
    pos.push(cx + rBot * Math.cos(a), cy - halfH, cz + rBot * Math.sin(a));
    norm.push(0, -1, 0);
  }
  for (let i = 0; i < segments; i++) {
    idx.push(botCenter, botCenter + 1 + i, botCenter + 1 + i + 1);
  }
}

function buildFlatNormalsGeometry(vertices: Float32Array, faces: Int32Array): {
  positions: number[];
  normals: number[];
  indices: number[];
} {
  const positions: number[] = [];
  const normals: number[] = [];
  const indices: number[] = [];
  for (let i = 0; i < faces.length; i += 3) {
    const i0 = faces[i];
    const i1 = faces[i + 1];
    const i2 = faces[i + 2];
    const ax = vertices[i0 * 3], ay = vertices[i0 * 3 + 1], az = vertices[i0 * 3 + 2];
    const bx = vertices[i1 * 3], by = vertices[i1 * 3 + 1], bz = vertices[i1 * 3 + 2];
    const cx = vertices[i2 * 3], cy = vertices[i2 * 3 + 1], cz = vertices[i2 * 3 + 2];
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    let nx = uy * vz - uz * vy;
    let ny = uz * vx - ux * vz;
    let nz = ux * vy - uy * vx;
    const len = Math.hypot(nx, ny, nz) || 1;
    nx /= len;
    ny /= len;
    nz /= len;
    const base = positions.length / 3;
    positions.push(ax, ay, az, bx, by, bz, cx, cy, cz);
    normals.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
    indices.push(base, base + 1, base + 2);
  }
  return { positions, normals, indices };
}

function quatY(rad: number): [number, number, number, number] {
  const half = rad / 2;
  return [0, Math.sin(half), 0, Math.cos(half)];
}

function quatX(rad: number): [number, number, number, number] {
  const half = rad / 2;
  return [Math.sin(half), 0, 0, Math.cos(half)];
}

function quatZ(rad: number): [number, number, number, number] {
  const half = rad / 2;
  return [0, 0, Math.sin(half), Math.cos(half)];
}

interface ClipDef {
  name: string;
  times: number[];
  rotations?: [number, number, number, number][];
  translations?: [number, number, number][];
  targetNode: number;
}

function encodeGlb(
  parts: MeshPrimitiveData[],
  clips: ClipDef[]
): Buffer {
  const binChunks: Buffer[] = [];
  let byteOffset = 0;

  const bufferViews: Record<string, unknown>[] = [];
  const accessors: Record<string, unknown>[] = [];
  const materials: Record<string, unknown>[] = [];
  const meshes: Record<string, unknown>[] = [];
  const nodes: Record<string, unknown>[] = [{ name: "Root", children: [] as number[] }];

  const pushBytes = (buf: Buffer, target?: number): number => {
    while (byteOffset % 4 !== 0) {
      binChunks.push(Buffer.from([0]));
      byteOffset += 1;
    }
    const viewIdx = bufferViews.length;
    const view: Record<string, unknown> = {
      buffer: 0,
      byteOffset,
      byteLength: buf.byteLength,
    };
    if (target !== undefined) view.target = target;
    bufferViews.push(view);
    binChunks.push(buf);
    byteOffset += buf.byteLength;
    return viewIdx;
  };

  for (let i = 0; i < parts.length; i++) {
    const part = parts[i];
    const posArr = new Float32Array(part.positions);
    const normArr = new Float32Array(part.normals);
    const idxArr = new Uint16Array(part.indices);

    let minX = Infinity, minY = Infinity, minZ = Infinity;
    let maxX = -Infinity, maxY = -Infinity, maxZ = -Infinity;
    for (let k = 0; k < posArr.length; k += 3) {
      minX = Math.min(minX, posArr[k]);
      minY = Math.min(minY, posArr[k + 1]);
      minZ = Math.min(minZ, posArr[k + 2]);
      maxX = Math.max(maxX, posArr[k]);
      maxY = Math.max(maxY, posArr[k + 1]);
      maxZ = Math.max(maxZ, posArr[k + 2]);
    }

    const posView = pushBytes(
      Buffer.from(posArr.buffer, posArr.byteOffset, posArr.byteLength),
      34962
    );
    const posAcc = accessors.length;
    accessors.push({
      bufferView: posView,
      componentType: 5126,
      count: posArr.length / 3,
      type: "VEC3",
      min: [minX, minY, minZ],
      max: [maxX, maxY, maxZ],
    });

    const normView = pushBytes(
      Buffer.from(normArr.buffer, normArr.byteOffset, normArr.byteLength),
      34962
    );
    const normAcc = accessors.length;
    accessors.push({
      bufferView: normView,
      componentType: 5126,
      count: normArr.length / 3,
      type: "VEC3",
    });

    const idxView = pushBytes(
      Buffer.from(idxArr.buffer, idxArr.byteOffset, idxArr.byteLength),
      34963
    );
    const idxAcc = accessors.length;
    accessors.push({
      bufferView: idxView,
      componentType: 5123,
      count: idxArr.length,
      type: "SCALAR",
    });

    materials.push({
      name: `${part.name}_mat`,
      pbrMetallicRoughness: {
        baseColorFactor: part.color,
        metallicFactor: part.metallic,
        roughnessFactor: part.roughness,
      },
      ...(part.emissive ? { emissiveFactor: part.emissive } : {}),
    });

    meshes.push({
      name: part.name,
      primitives: [
        {
          attributes: { POSITION: posAcc, NORMAL: normAcc },
          indices: idxAcc,
          material: i,
        },
      ],
    });

    const nodeIdx = nodes.length;
    const node: Record<string, unknown> = {
      name: part.name,
      mesh: i,
    };
    if (part.translation) node.translation = part.translation;
    if (part.rotation) node.rotation = part.rotation;
    nodes.push(node);
    (nodes[0].children as number[]).push(nodeIdx);
  }

  const animations: Record<string, unknown>[] = [];
  for (const clip of clips) {
    const tArr = new Float32Array(clip.times);
    const tView = pushBytes(Buffer.from(tArr.buffer, tArr.byteOffset, tArr.byteLength));
    const tAcc = accessors.length;
    accessors.push({
      bufferView: tView,
      componentType: 5126,
      count: tArr.length,
      type: "SCALAR",
      min: [tArr[0]],
      max: [tArr[tArr.length - 1]],
    });

    const samplers: Record<string, unknown>[] = [];
    const channels: Record<string, unknown>[] = [];

    if (clip.rotations) {
      const rArr = new Float32Array(clip.rotations.flat());
      const rView = pushBytes(Buffer.from(rArr.buffer, rArr.byteOffset, rArr.byteLength));
      const rAcc = accessors.length;
      accessors.push({
        bufferView: rView,
        componentType: 5126,
        count: clip.rotations.length,
        type: "VEC4",
      });
      const samplerIdx = samplers.length;
      samplers.push({ input: tAcc, interpolation: "LINEAR", output: rAcc });
      channels.push({ sampler: samplerIdx, target: { node: clip.targetNode, path: "rotation" } });
    }

    if (clip.translations) {
      const trArr = new Float32Array(clip.translations.flat());
      const trView = pushBytes(Buffer.from(trArr.buffer, trArr.byteOffset, trArr.byteLength));
      const trAcc = accessors.length;
      accessors.push({
        bufferView: trView,
        componentType: 5126,
        count: clip.translations.length,
        type: "VEC3",
      });
      const samplerIdx = samplers.length;
      samplers.push({ input: tAcc, interpolation: "LINEAR", output: trAcc });
      channels.push({ sampler: samplerIdx, target: { node: clip.targetNode, path: "translation" } });
    }

    animations.push({ name: clip.name, samplers, channels });
  }

  while (byteOffset % 4 !== 0) {
    binChunks.push(Buffer.from([0]));
    byteOffset += 1;
  }
  const binBuffer = Buffer.concat(binChunks, byteOffset);

  const gltf: Record<string, unknown> = {
    asset: { version: "2.0", generator: "ARE SoftwareGPU Procedural GLB Fallback" },
    scene: 0,
    scenes: [{ nodes: [0] }],
    nodes,
    meshes,
    materials,
    accessors,
    bufferViews,
    buffers: [{ byteLength: binBuffer.byteLength }],
  };
  if (animations.length > 0) {
    gltf.animations = animations;
  }

  let jsonBuf = Buffer.from(JSON.stringify(gltf), "utf8");
  const jsonPad = (4 - (jsonBuf.byteLength % 4)) % 4;
  if (jsonPad > 0) {
    jsonBuf = Buffer.concat([jsonBuf, Buffer.alloc(jsonPad, 0x20)]);
  }

  const totalLength = 12 + 8 + jsonBuf.byteLength + 8 + binBuffer.byteLength;
  const header = Buffer.alloc(12);
  header.write("glTF", 0, 4, "ascii");
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(totalLength, 8);

  const jsonChunkHdr = Buffer.alloc(8);
  jsonChunkHdr.writeUInt32LE(jsonBuf.byteLength, 0);
  jsonChunkHdr.write("JSON", 4, 4, "ascii");

  const binChunkHdr = Buffer.alloc(8);
  binChunkHdr.writeUInt32LE(binBuffer.byteLength, 0);
  binChunkHdr.write("BIN\0", 4, 4, "ascii");

  return Buffer.concat([header, jsonChunkHdr, jsonBuf, binChunkHdr, binBuffer], totalLength);
}

function makeCharacterParts(
  bodyColor: [number, number, number, number],
  accentColor: [number, number, number, number],
  weaponType: "staff" | "daggers" | "axe" | "sword"
): MeshPrimitiveData[] {
  const bodyPos: number[] = [];
  const bodyNorm: number[] = [];
  const bodyIdx: number[] = [];
  // Torso + legs + shoulders + head
  appendCylinder(bodyPos, bodyNorm, bodyIdx, 0, 0.45, 0, 0.22, 0.3, 0.9);
  appendBox(bodyPos, bodyNorm, bodyIdx, 0, 1.15, 0, 0.44, 0.52, 0.26);
  appendBox(bodyPos, bodyNorm, bodyIdx, -0.14, 0.22, 0, 0.14, 0.44, 0.16);
  appendBox(bodyPos, bodyNorm, bodyIdx, 0.14, 0.22, 0, 0.14, 0.44, 0.16);
  appendCylinder(bodyPos, bodyNorm, bodyIdx, 0, 1.56, 0, 0.15, 0.17, 0.3, 12);

  const wPos: number[] = [];
  const wNorm: number[] = [];
  const wIdx: number[] = [];
  if (weaponType === "staff") {
    appendCylinder(wPos, wNorm, wIdx, 0.36, 0.95, 0.15, 0.03, 0.03, 1.7, 10);
    appendCylinder(wPos, wNorm, wIdx, 0.36, 1.85, 0.15, 0.12, 0.04, 0.22, 12);
    appendCylinder(bodyPos, bodyNorm, bodyIdx, 0, 1.78, 0, 0.02, 0.28, 0.32, 12);
  } else if (weaponType === "daggers") {
    appendBox(wPos, wNorm, wIdx, 0.34, 0.9, 0.25, 0.05, 0.05, 0.55);
    appendBox(wPos, wNorm, wIdx, -0.34, 0.9, 0.25, 0.05, 0.05, 0.55);
  } else if (weaponType === "axe") {
    appendCylinder(wPos, wNorm, wIdx, 0.38, 1.0, 0.18, 0.035, 0.035, 1.35, 10);
    appendBox(wPos, wNorm, wIdx, 0.38, 1.55, 0.24, 0.08, 0.34, 0.42);
  } else {
    appendBox(wPos, wNorm, wIdx, 0.36, 1.15, 0.22, 0.05, 0.95, 0.08);
    appendBox(wPos, wNorm, wIdx, -0.34, 1.05, 0.18, 0.08, 0.52, 0.38);
  }

  return [
    {
      name: "CharacterBody",
      positions: bodyPos,
      normals: bodyNorm,
      indices: bodyIdx,
      color: bodyColor,
      metallic: 0.18,
      roughness: 0.65,
    },
    {
      name: "Weapon",
      positions: wPos,
      normals: wNorm,
      indices: wIdx,
      color: accentColor,
      metallic: weaponType === "staff" ? 0.3 : 0.78,
      roughness: 0.28,
      emissive: weaponType === "staff" ? [0.15, 0.55, 0.75] : undefined,
    },
  ];
}

const VALID_ALIASES = new Set(["mage", "assassin", "axe", "sword", "log", "boulder"]);
const glbCache = new Map<string, Buffer>();

export function isValidArenaAssetAlias(alias: string): boolean {
  return VALID_ALIASES.has(alias);
}

export function getProceduralArenaGlb(alias: string): Buffer {
  const cached = glbCache.get(alias);
  if (cached) return cached;

  let parts: MeshPrimitiveData[];
  let clips: ClipDef[] = [];

  switch (alias) {
    case "mage":
      parts = makeCharacterParts([0.24, 0.36, 0.66, 1], [0.45, 0.85, 0.98, 1], "staff");
      clips = [
        {
          name: "Charged_Spell_Cast",
          targetNode: 2,
          times: [0, 0.5, 1.0, 1.5, 2.0],
          rotations: [quatX(0), quatX(-0.35), quatX(-0.55), quatX(-0.2), quatX(0)],
          translations: [[0, 0, 0], [0, 0.16, 0], [0, 0.24, 0], [0, 0.1, 0], [0, 0, 0]],
        },
        {
          name: "Idle_Arcane",
          targetNode: 0,
          times: [0, 1.0, 2.0],
          translations: [[0, 0, 0], [0, 0.06, 0], [0, 0, 0]],
        },
      ];
      break;
    case "assassin":
      parts = makeCharacterParts([0.19, 0.21, 0.27, 1], [0.78, 0.24, 0.32, 1], "daggers");
      clips = [
        {
          name: "Dodge_and_Counter",
          targetNode: 0,
          times: [0, 0.35, 0.8, 1.25, 1.6],
          rotations: [quatY(0), quatY(-0.55), quatY(0.75), quatY(0.25), quatY(0)],
          translations: [[0, 0, 0], [-0.18, 0.08, 0.1], [0.18, 0.04, -0.1], [0.06, 0.02, 0], [0, 0, 0]],
        },
        {
          name: "Stealth_Stance",
          targetNode: 0,
          times: [0, 0.9, 1.8],
          rotations: [quatY(-0.15), quatY(0.15), quatY(-0.15)],
        },
      ];
      break;
    case "axe":
      parts = makeCharacterParts([0.52, 0.28, 0.21, 1], [0.76, 0.78, 0.82, 1], "axe");
      clips = [
        {
          name: "Axe_Spin_Attack",
          targetNode: 0,
          times: [0, 0.4, 0.8, 1.2, 1.6],
          rotations: [
            quatY(0),
            quatY(Math.PI * 0.5),
            quatY(Math.PI),
            quatY(Math.PI * 1.5),
            quatY(Math.PI * 2),
          ],
        },
        {
          name: "Guard_Ready",
          targetNode: 2,
          times: [0, 0.8, 1.6],
          rotations: [quatZ(0), quatZ(0.22), quatZ(0)],
        },
      ];
      break;
    case "sword":
      parts = makeCharacterParts([0.28, 0.42, 0.5, 1], [0.85, 0.75, 0.42, 1], "sword");
      clips = [
        {
          name: "Sword_Judgment",
          targetNode: 2,
          times: [0, 0.45, 0.9, 1.4, 1.8],
          rotations: [quatX(0), quatX(-0.65), quatX(0.55), quatX(0.15), quatX(0)],
        },
        {
          name: "Parry_Stance",
          targetNode: 0,
          times: [0, 0.9, 1.8],
          rotations: [quatY(0.12), quatY(-0.12), quatY(0.12)],
        },
      ];
      break;
    case "log": {
      const pos: number[] = [];
      const norm: number[] = [];
      const idx: number[] = [];
      appendCylinder(pos, norm, idx, 0, 0, 0, 0.26, 0.3, 1.55, 14);
      parts = [
        {
          name: "Log",
          positions: pos,
          normals: norm,
          indices: idx,
          color: [0.38, 0.26, 0.17, 1],
          metallic: 0.04,
          roughness: 0.9,
          rotation: quatZ(Math.PI / 2),
        },
      ];
      break;
    }
    case "boulder": {
      const { vertices, faces } = buildProceduralMesh(686, 8, 12);
      const geom = buildFlatNormalsGeometry(vertices, faces);
      parts = [
        {
          name: "Boulder",
          positions: geom.positions,
          normals: geom.normals,
          indices: geom.indices,
          color: [0.46, 0.49, 0.53, 1],
          metallic: 0.08,
          roughness: 0.88,
        },
      ];
      break;
    }
    default:
      throw new Error("UNKNOWN_ARENA_ALIAS");
  }

  const glb = encodeGlb(parts, clips);
  glbCache.set(alias, glb);
  return glb;
}
