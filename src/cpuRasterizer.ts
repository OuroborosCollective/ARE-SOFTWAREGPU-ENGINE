import { execFileSync } from "node:child_process";
import crypto from "node:crypto";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  bucket,
  configuredLearner,
  implementationId,
  measuredBytes,
  scopeKey,
} from "./learning.ts";
import type { LearningReceipt } from "./learning.ts";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const NATIVE_CLI_PATH = path.resolve(__dirname, "..", "native", "build", "are_raster_cli");

export type RenderBackend = "tiles" | "tiles-plan" | "bands" | "native-cpp";

export const BACKENDS: readonly RenderBackend[] = ["tiles", "tiles-plan", "bands", "native-cpp"];

export interface PresetSpec {
  id: string;
  label: string;
  seed: number;
  pixels: 64 | 128 | 256;
  backend: RenderBackend;
}

export const TEST_PRESETS: readonly PresetSpec[] = [
  { id: "schnelltest", label: "Schnelltest · 64 Pixel", seed: 686, pixels: 64, backend: "tiles" },
  { id: "standard", label: "Standard · 128 Pixel", seed: 686, pixels: 128, backend: "tiles-plan" },
  { id: "detailtest", label: "Detailtest · 256 Pixel", seed: 1234, pixels: 256, backend: "tiles-plan" },
  { id: "vergleich", label: "Vergleich · Referenzrenderer", seed: 686, pixels: 128, backend: "bands" },
  { id: "native_cpp", label: "Native C++17 · 128 Pixel", seed: 686, pixels: 128, backend: "native-cpp" },
];

export function isNativeCppAvailable(): boolean {
  return fs.existsSync(NATIVE_CLI_PATH);
}

export interface CameraConfig {
  yaw_degrees: number;
  pitch_degrees: number;
  center_y: number;
  x_half_extent: number;
  y_half_extent: number;
}

export const DEFAULT_CAMERA: CameraConfig = {
  yaw_degrees: 25.0,
  pitch_degrees: 20.0,
  center_y: 0.0,
  x_half_extent: 1.6,
  y_half_extent: 1.6,
};

const MESH_RADIUS = 0.55;
const FLAT_COLOR: [number, number, number] = [0.8, 0.7, 0.45];
const MIN_W = 1.0e-7;

export interface Vec4 {
  x: number;
  y: number;
  z: number;
  w: number;
}

export interface ScreenVertex {
  x: number;
  y: number;
  z: number;
  invW: number;
  color: [number, number, number];
}

export interface PreparedTriangle {
  s0: ScreenVertex;
  s1: ScreenVertex;
  s2: ScreenVertex;
  area: number;
}

function sha256Hex(data: Buffer | Uint8Array | string): string {
  return crypto.createHash("sha256").update(data).digest("hex");
}

function canonicalJson(obj: unknown): string {
  if (obj === null || typeof obj !== "object") {
    return JSON.stringify(obj);
  }
  if (Array.isArray(obj)) {
    return "[" + obj.map((item) => canonicalJson(item)).join(",") + "]";
  }
  const record = obj as Record<string, unknown>;
  const keys = Object.keys(record).sort();
  return (
    "{" +
    keys
      .filter((k) => record[k] !== undefined)
      .map((k) => JSON.stringify(k) + ":" + canonicalJson(record[k]))
      .join(",") +
    "}"
  );
}

function prngFloats(seed: number, label: Buffer, count: number): Float64Array {
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  let counter = 0;
  const seedBuf = Buffer.allocUnsafe(8);
  seedBuf.writeBigUInt64LE(BigInt(seed), 0);
  const ctrBuf = Buffer.allocUnsafe(4);

  while (totalBytes < count * 4) {
    ctrBuf.writeUInt32LE(counter, 0);
    const digest = crypto
      .createHash("sha256")
      .update(seedBuf)
      .update(label)
      .update(ctrBuf)
      .digest();
    chunks.push(digest);
    totalBytes += digest.length;
    counter += 1;
  }

  const combined = Buffer.concat(chunks, totalBytes);
  const out = new Float64Array(count);
  for (let i = 0; i < count; i++) {
    out[i] = combined.readUInt32LE(i * 4) / 4294967296;
  }
  return out;
}

export function buildProceduralMesh(
  seed: number,
  rings = 10,
  segments = 20
): { vertices: Float32Array; faces: Int32Array } {
  const vertexCount = (rings + 1) * segments;
  const noise = prngFloats(seed, Buffer.from("aurion-phase4-mesh"), vertexCount);
  const vertices = new Float32Array(vertexCount * 3);

  let k = 0;
  for (let i = 0; i <= rings; i++) {
    const theta = (Math.PI * i) / rings;
    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    for (let j = 0; j < segments; j++) {
      const phi = (2.0 * Math.PI * j) / segments;
      const radius = MESH_RADIUS * (1.0 + 0.3 * (2.0 * noise[k] - 1.0));
      vertices[k * 3 + 0] = Math.fround(radius * sinT * Math.cos(phi));
      vertices[k * 3 + 1] = Math.fround(radius * cosT);
      vertices[k * 3 + 2] = Math.fround(radius * sinT * Math.sin(phi));
      k += 1;
    }
  }

  const faces = new Int32Array(rings * segments * 2 * 3);
  let fk = 0;
  for (let i = 0; i < rings; i++) {
    for (let j = 0; j < segments; j++) {
      const a = i * segments + j;
      const b = i * segments + ((j + 1) % segments);
      const c = (i + 1) * segments + j;
      const d = (i + 1) * segments + ((j + 1) % segments);
      faces[fk++] = a;
      faces[fk++] = c;
      faces[fk++] = b;
      faces[fk++] = b;
      faces[fk++] = c;
      faces[fk++] = d;
    }
  }

  return { vertices, faces };
}

function meshDigest(vertices: Float32Array, faces: Int32Array): string {
  const vBuf = Buffer.from(vertices.buffer, vertices.byteOffset, vertices.byteLength);
  const fBuf = Buffer.from(faces.buffer, faces.byteOffset, faces.byteLength);
  return crypto.createHash("sha256").update(vBuf).update(fBuf).digest("hex");
}

function cameraTransform(vertices: Float32Array, config: CameraConfig): Vec4[] {
  const yaw = (config.yaw_degrees * Math.PI) / 180;
  const pitch = (config.pitch_degrees * Math.PI) / 180;
  const cy = config.center_y;
  const spanX = config.x_half_extent;
  const spanY = config.y_half_extent;
  const cosYaw = Math.cos(yaw);
  const sinYaw = Math.sin(yaw);
  const cosPitch = Math.cos(pitch);
  const sinPitch = Math.sin(pitch);

  const count = vertices.length / 3;
  const clip: Vec4[] = new Array(count);
  for (let i = 0; i < count; i++) {
    const x = vertices[i * 3 + 0];
    const y = vertices[i * 3 + 1];
    const z = vertices[i * 3 + 2];
    const rx = cosYaw * x - sinYaw * z;
    const rz = sinYaw * x + cosYaw * z;
    const ry = cosPitch * (y - cy) - sinPitch * rz;
    const depth = sinPitch * (y - cy) + cosPitch * rz;
    clip[i] = {
      x: rx / spanX,
      y: ry / spanY,
      z: depth,
      w: 1.0,
    };
  }
  return clip;
}

function orientDoubleSided(clip: Vec4[], faces: Int32Array): Int32Array {
  const oriented = new Int32Array(faces);
  for (let i = 0; i < oriented.length; i += 3) {
    const i0 = oriented[i];
    const i1 = oriented[i + 1];
    const i2 = oriented[i + 2];
    const v0 = clip[i0];
    const v1 = clip[i1];
    const v2 = clip[i2];
    const abx = v1.x - v0.x;
    const aby = v1.y - v0.y;
    const acx = v2.x - v0.x;
    const acy = v2.y - v0.y;
    const orient = abx * acy - aby * acx;
    if (orient < 0) {
      oriented[i + 1] = i2;
      oriented[i + 2] = i1;
    }
  }
  return oriented;
}

interface ClipVertex {
  pos: Vec4;
  color: [number, number, number];
}

function planeDistance(pos: Vec4, plane: number): number {
  switch (plane) {
    case 0:
      return pos.w + pos.x;
    case 1:
      return pos.w - pos.x;
    case 2:
      return pos.w + pos.y;
    case 3:
      return pos.w - pos.y;
    case 4:
      return pos.w + pos.z;
    case 5:
      return pos.w - pos.z;
    default:
      return pos.w - MIN_W;
  }
}

function interpolateClip(a: ClipVertex, b: ClipVertex, t: number): ClipVertex {
  return {
    pos: {
      x: a.pos.x + t * (b.pos.x - a.pos.x),
      y: a.pos.y + t * (b.pos.y - a.pos.y),
      z: a.pos.z + t * (b.pos.z - a.pos.z),
      w: a.pos.w + t * (b.pos.w - a.pos.w),
    },
    color: [
      a.color[0] + t * (b.color[0] - a.color[0]),
      a.color[1] + t * (b.color[1] - a.color[1]),
      a.color[2] + t * (b.color[2] - a.color[2]),
    ],
  };
}

function clipTriangle(v0: ClipVertex, v1: ClipVertex, v2: ClipVertex): [ClipVertex, ClipVertex, ClipVertex][] {
  let polygon: ClipVertex[] = [v0, v1, v2];
  for (let plane = 0; plane < 7; plane++) {
    if (polygon.length === 0) break;
    const output: ClipVertex[] = [];
    let prev = polygon[polygon.length - 1];
    let prevDist = planeDistance(prev.pos, plane);
    let prevInside = prevDist >= 0;

    for (const curr of polygon) {
      const currDist = planeDistance(curr.pos, plane);
      const currInside = currDist >= 0;
      if (prevInside !== currInside) {
        const frac = prevDist / (prevDist - currDist);
        output.push(interpolateClip(prev, curr, frac));
      }
      if (currInside) {
        output.push(curr);
      }
      prev = curr;
      prevDist = currDist;
      prevInside = currInside;
    }
    polygon = output;
  }

  if (polygon.length < 3) return [];
  const tris: [ClipVertex, ClipVertex, ClipVertex][] = [];
  for (let i = 1; i < polygon.length - 1; i++) {
    tris.push([polygon[0], polygon[i], polygon[i + 1]]);
  }
  return tris;
}

function toScreenVertex(v: ClipVertex, width: number, height: number): ScreenVertex {
  const invW = 1.0 / v.pos.w;
  const ndcX = v.pos.x * invW;
  const ndcY = v.pos.y * invW;
  const ndcZ = v.pos.z * invW;
  return {
    x: (ndcX + 1.0) * 0.5 * width,
    y: (1.0 - ndcY) * 0.5 * height,
    z: ndcZ,
    invW,
    color: v.color,
  };
}

function edgeFn(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
  return (px - ax) * (by - ay) - (py - ay) * (bx - ax);
}

function isTopLeft(ax: number, ay: number, bx: number, by: number): boolean {
  const dy = by - ay;
  if (dy !== 0) return dy > 0;
  return bx - ax < 0;
}

export function prepareTriangles(
  clipVerts: ClipVertex[],
  faces: Int32Array,
  width: number,
  height: number
): PreparedTriangle[] {
  const out: PreparedTriangle[] = [];
  for (let i = 0; i < faces.length; i += 3) {
    const clipped = clipTriangle(
      clipVerts[faces[i]],
      clipVerts[faces[i + 1]],
      clipVerts[faces[i + 2]]
    );
    for (const [cv0, cv1, cv2] of clipped) {
      const s0 = toScreenVertex(cv0, width, height);
      const s1 = toScreenVertex(cv1, width, height);
      const s2 = toScreenVertex(cv2, width, height);
      const area = edgeFn(s0.x, s0.y, s1.x, s1.y, s2.x, s2.y);
      if (area > 0) {
        out.push({ s0, s1, s2, area });
      }
    }
  }
  return out;
}

export class Framebuffer {
  readonly width: number;
  readonly height: number;
  readonly colorBuffer: Uint8Array;
  readonly depthBuffer: Float32Array;
  lastExportLearningReceipt: LearningReceipt | null = null;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.colorBuffer = new Uint8Array(width * height * 4);
    this.depthBuffer = new Float32Array(width * height);
    this.depthBuffer.fill(1.0);
  }

  clone(): Framebuffer {
    const copy = new Framebuffer(this.width, this.height);
    copy.colorBuffer.set(this.colorBuffer);
    copy.depthBuffer.set(this.depthBuffer);
    return copy;
  }

  clear(r = 16, g = 25, b = 38, a = 255, depth = 1.0): void {
    const count = this.width * this.height;
    for (let i = 0; i < count; i++) {
      const off = i * 4;
      this.colorBuffer[off] = r;
      this.colorBuffer[off + 1] = g;
      this.colorBuffer[off + 2] = b;
      this.colorBuffer[off + 3] = a;
    }
    this.depthBuffer.fill(depth);
  }

  stateSha256(): string {
    const dBuf = Buffer.from(
      this.depthBuffer.buffer,
      this.depthBuffer.byteOffset,
      this.depthBuffer.byteLength
    );
    return crypto.createHash("sha256").update(this.colorBuffer).update(dBuf).digest("hex");
  }

  coveredPixels(): number {
    let count = 0;
    for (let i = 0; i < this.depthBuffer.length; i++) {
      if (this.depthBuffer[i] < 1.0) count++;
    }
    return count;
  }

  private writeBmpHeaders(buf: Buffer, imgSize: number): void {
    const w = this.width;
    const h = this.height;
    const fileSize = 54 + imgSize;
    buf.write("BM", 0, 2, "ascii");
    buf.writeUInt32LE(fileSize, 2);
    buf.writeUInt16LE(0, 6);
    buf.writeUInt16LE(0, 8);
    buf.writeUInt32LE(54, 10);

    buf.writeUInt32LE(40, 14);
    buf.writeUInt32LE(w, 18);
    buf.writeUInt32LE(h, 22);
    buf.writeUInt16LE(1, 26);
    buf.writeUInt16LE(24, 28);
    buf.writeUInt32LE(0, 30);
    buf.writeUInt32LE(imgSize, 34);
    buf.writeUInt32LE(2835, 38);
    buf.writeUInt32LE(2835, 42);
    buf.writeUInt32LE(0, 46);
    buf.writeUInt32LE(0, 50);
  }

  toBmpBytes(): Buffer {
    return this.toBmpBytesReference();
  }

  toBmpBytesReference(): Buffer {
    const w = this.width;
    const h = this.height;
    const rowStride = (w * 3 + 3) & ~3;
    const imgSize = rowStride * h;
    const buf = Buffer.alloc(54 + imgSize);
    this.writeBmpHeaders(buf, imgSize);

    for (let row = 0; row < h; row++) {
      const srcY = h - 1 - row;
      const dstRowStart = 54 + row * rowStride;
      const srcRowStart = srcY * w * 4;
      for (let x = 0; x < w; x++) {
        const s = srcRowStart + x * 4;
        const d = dstRowStart + x * 3;
        buf[d] = this.colorBuffer[s + 2];
        buf[d + 1] = this.colorBuffer[s + 1];
        buf[d + 2] = this.colorBuffer[s];
      }
    }
    return buf;
  }

  toBmpBytesCandidate(): Buffer {
    const w = this.width;
    const h = this.height;
    const rowStride = (w * 3 + 3) & ~3;
    const imgSize = rowStride * h;
    const buf = Buffer.allocUnsafe(54 + imgSize);
    this.writeBmpHeaders(buf, imgSize);

    const color = this.colorBuffer;
    const rowBytes = w * 4;
    const padBytes = rowStride - w * 3;
    for (let row = 0; row < h; row++) {
      let src = (h - 1 - row) * rowBytes;
      let dst = 54 + row * rowStride;
      const end = src + rowBytes;
      while (src < end) {
        buf[dst] = color[src + 2];
        buf[dst + 1] = color[src + 1];
        buf[dst + 2] = color[src];
        src += 4;
        dst += 3;
      }
      for (let p = 0; p < padBytes; p++) {
        buf[dst + p] = 0;
      }
    }
    return buf;
  }

  toBmpBytesWithLearning(): Buffer {
    const { bytes, receipt } = measuredBytes(
      "bmp-byte-export",
      this.width,
      this.height,
      this.colorBuffer.byteLength,
      () => this.toBmpBytesReference(),
      () => this.toBmpBytesCandidate(),
      __filename
    );
    this.lastExportLearningReceipt = receipt;
    return bytes;
  }
}

function shadeTriangleRect(
  fb: Framebuffer,
  tri: PreparedTriangle,
  left: number,
  right: number,
  top: number,
  bottom: number
): void {
  const { s0, s1, s2, area } = tri;
  const invArea = 1.0 / area;
  const tl0 = isTopLeft(s1.x, s1.y, s2.x, s2.y);
  const tl1 = isTopLeft(s2.x, s2.y, s0.x, s0.y);
  const tl2 = isTopLeft(s0.x, s0.y, s1.x, s1.y);
  const w = fb.width;

  for (let y = top; y <= bottom; y++) {
    const py = y + 0.5;
    for (let x = left; x <= right; x++) {
      const px = x + 0.5;
      const e0 = edgeFn(s1.x, s1.y, s2.x, s2.y, px, py);
      if (tl0 ? e0 < 0 : e0 <= 0) continue;
      const e1 = edgeFn(s2.x, s2.y, s0.x, s0.y, px, py);
      if (tl1 ? e1 < 0 : e1 <= 0) continue;
      const e2 = edgeFn(s0.x, s0.y, s1.x, s1.y, px, py);
      if (tl2 ? e2 < 0 : e2 <= 0) continue;

      const b0 = e0 * invArea;
      const b1 = e1 * invArea;
      const b2 = e2 * invArea;
      const z = b0 * s0.z + b1 * s1.z + b2 * s2.z;
      const idx = y * w + x;
      if (z < fb.depthBuffer[idx]) {
        fb.depthBuffer[idx] = z;
        const wRecip = b0 * s0.invW + b1 * s1.invW + b2 * s2.invW;
        const rNorm =
          wRecip !== 0
            ? (b0 * s0.color[0] * s0.invW +
                b1 * s1.color[0] * s1.invW +
                b2 * s2.color[0] * s2.invW) /
              wRecip
            : s0.color[0];
        const gNorm =
          wRecip !== 0
            ? (b0 * s0.color[1] * s0.invW +
                b1 * s1.color[1] * s1.invW +
                b2 * s2.color[1] * s2.invW) /
              wRecip
            : s0.color[1];
        const bNorm =
          wRecip !== 0
            ? (b0 * s0.color[2] * s0.invW +
                b1 * s1.color[2] * s1.invW +
                b2 * s2.color[2] * s2.invW) /
              wRecip
            : s0.color[2];
        const off = idx * 4;
        fb.colorBuffer[off] = Math.max(0, Math.min(255, Math.trunc(rNorm * 255)));
        fb.colorBuffer[off + 1] = Math.max(0, Math.min(255, Math.trunc(gNorm * 255)));
        fb.colorBuffer[off + 2] = Math.max(0, Math.min(255, Math.trunc(bNorm * 255)));
        fb.colorBuffer[off + 3] = 255;
      }
    }
  }
}

export function rasterizePrepared(
  fb: Framebuffer,
  triangles: PreparedTriangle[],
  backend: RenderBackend,
  tileSize = 32
): Record<string, unknown> | null {
  const w = fb.width;
  const h = fb.height;

  if (backend === "bands") {
    const numBands = Math.max(1, Math.floor(h / tileSize));
    const bandHeight = Math.floor((h + numBands - 1) / numBands);
    for (let b = 0; b < numBands; b++) {
      const yStart = b * bandHeight;
      const yEnd = Math.min((b + 1) * bandHeight, h);
      for (const tri of triangles) {
        const minX = Math.max(0, Math.floor(Math.min(tri.s0.x, tri.s1.x, tri.s2.x)));
        const maxX = Math.min(w - 1, Math.ceil(Math.max(tri.s0.x, tri.s1.x, tri.s2.x)));
        const minY = Math.max(yStart, Math.floor(Math.min(tri.s0.y, tri.s1.y, tri.s2.y)));
        const maxY = Math.min(yEnd - 1, Math.ceil(Math.max(tri.s0.y, tri.s1.y, tri.s2.y)));
        if (minX <= maxX && minY <= maxY) {
          shadeTriangleRect(fb, tri, minX, maxX, minY, maxY);
        }
      }
    }
    return {
      policy: `bands-${tileSize}`,
      tile_size: tileSize,
      bands: numBands,
      triangles: triangles.length,
    };
  }

  interface BinnedCandidate {
    tri: PreparedTriangle;
    x0: number;
    x1: number;
    y0: number;
    y1: number;
  }

  if (backend === "tiles-plan") {
    const tilesX = Math.max(1, Math.ceil(w / tileSize));
    const tilesY = Math.max(1, Math.ceil(h / tileSize));
    const flatBins: (BinnedCandidate[] | null)[] = new Array(tilesX * tilesY).fill(null);
    let bboxSamples = 0;
    let candidatePairs = 0;
    let activeTiles = 0;

    for (const tri of triangles) {
      const x0 = Math.max(0, Math.floor(Math.min(tri.s0.x, tri.s1.x, tri.s2.x)));
      const x1 = Math.min(w - 1, Math.ceil(Math.max(tri.s0.x, tri.s1.x, tri.s2.x)));
      const y0 = Math.max(0, Math.floor(Math.min(tri.s0.y, tri.s1.y, tri.s2.y)));
      const y1 = Math.min(h - 1, Math.ceil(Math.max(tri.s0.y, tri.s1.y, tri.s2.y)));
      if (x0 > x1 || y0 > y1) continue;

      const tx0 = (x0 / tileSize) | 0;
      const tx1 = (x1 / tileSize) | 0;
      const ty0 = (y0 / tileSize) | 0;
      const ty1 = (y1 / tileSize) | 0;
      candidatePairs += (tx1 - tx0 + 1) * (ty1 - ty0 + 1);
      bboxSamples += (x1 - x0 + 1) * (y1 - y0 + 1);
      const entry: BinnedCandidate = { tri, x0, x1, y0, y1 };

      for (let ty = ty0; ty <= ty1; ty++) {
        const rowOffset = ty * tilesX;
        for (let tx = tx0; tx <= tx1; tx++) {
          const idx = rowOffset + tx;
          let list = flatBins[idx];
          if (list === null) {
            list = [];
            flatBins[idx] = list;
            activeTiles += 1;
          }
          list.push(entry);
        }
      }
    }

    for (let ty = 0; ty < tilesY; ty++) {
      const tileY0 = ty * tileSize;
      const tileY1 = Math.min(h - 1, tileY0 + tileSize - 1);
      const rowOffset = ty * tilesX;
      for (let tx = 0; tx < tilesX; tx++) {
        const candidates = flatBins[rowOffset + tx];
        if (candidates === null) continue;
        const tileX0 = tx * tileSize;
        const tileX1 = Math.min(w - 1, tileX0 + tileSize - 1);
        for (let i = 0; i < candidates.length; i++) {
          const c = candidates[i];
          const left = c.x0 > tileX0 ? c.x0 : tileX0;
          const right = c.x1 < tileX1 ? c.x1 : tileX1;
          const top = c.y0 > tileY0 ? c.y0 : tileY0;
          const bottom = c.y1 < tileY1 ? c.y1 : tileY1;
          if (left <= right && top <= bottom) {
            shadeTriangleRect(fb, c.tri, left, right, top, bottom);
          }
        }
      }
    }

    return {
      policy: "batch-first-v1",
      tile_size: tileSize,
      active_tiles: activeTiles,
      triangles: triangles.length,
      bbox_samples: bboxSamples,
      binned_pairs: candidatePairs,
    };
  }

  const bins = new Map<string, BinnedCandidate[]>();

  for (const tri of triangles) {
    const x0 = Math.max(0, Math.floor(Math.min(tri.s0.x, tri.s1.x, tri.s2.x)));
    const x1 = Math.min(w - 1, Math.ceil(Math.max(tri.s0.x, tri.s1.x, tri.s2.x)));
    const y0 = Math.max(0, Math.floor(Math.min(tri.s0.y, tri.s1.y, tri.s2.y)));
    const y1 = Math.min(h - 1, Math.ceil(Math.max(tri.s0.y, tri.s1.y, tri.s2.y)));
    if (x0 > x1 || y0 > y1) continue;

    const tx0 = Math.floor(x0 / tileSize);
    const tx1 = Math.floor(x1 / tileSize);
    const ty0 = Math.floor(y0 / tileSize);
    const ty1 = Math.floor(y1 / tileSize);

    for (let ty = ty0; ty <= ty1; ty++) {
      for (let tx = tx0; tx <= tx1; tx++) {
        const key = `${ty}:${tx}`;
        let list = bins.get(key);
        if (!list) {
          list = [];
          bins.set(key, list);
        }
        list.push({ tri, x0, x1, y0, y1 });
      }
    }
  }

  const sortedCoords = [...bins.keys()].sort((a, b) => {
    const [ay, ax] = a.split(":").map(Number);
    const [by, bx] = b.split(":").map(Number);
    return ay !== by ? ay - by : ax - bx;
  });

  for (const coord of sortedCoords) {
    const [ty, tx] = coord.split(":").map(Number);
    const tileX0 = tx * tileSize;
    const tileY0 = ty * tileSize;
    const tileX1 = Math.min(w - 1, tileX0 + tileSize - 1);
    const tileY1 = Math.min(h - 1, tileY0 + tileSize - 1);
    const candidates = bins.get(coord)!;
    for (const c of candidates) {
      const left = Math.max(c.x0, tileX0);
      const right = Math.min(c.x1, tileX1);
      const top = Math.max(c.y0, tileY0);
      const bottom = Math.min(c.y1, tileY1);
      if (left <= right && top <= bottom) {
        shadeTriangleRect(fb, c.tri, left, right, top, bottom);
      }
    }
  }

  return null;
}

function f32Edge(ax: number, ay: number, bx: number, by: number, px: number, py: number): number {
  const dx1 = Math.fround(px - ax);
  const dy1 = Math.fround(by - ay);
  const dy2 = Math.fround(py - ay);
  const dx2 = Math.fround(bx - ax);
  return Math.fround(Math.fround(dx1 * dy1) - Math.fround(dy2 * dx2));
}

let cachedNativeBinary: { size: number; mtimeMs: number; sha256: string } | null = null;

function nativeCliBinarySha256(): string {
  const stat = fs.statSync(NATIVE_CLI_PATH);
  if (
    cachedNativeBinary &&
    cachedNativeBinary.size === stat.size &&
    cachedNativeBinary.mtimeMs === stat.mtimeMs
  ) {
    return cachedNativeBinary.sha256;
  }
  const binarySha256 = sha256Hex(fs.readFileSync(NATIVE_CLI_PATH));
  cachedNativeBinary = { size: stat.size, mtimeMs: stat.mtimeMs, sha256: binarySha256 };
  return binarySha256;
}

function rasterizeNativeCpp(
  fb: Framebuffer,
  triangles: PreparedTriangle[]
): Record<string, unknown> {
  if (!isNativeCppAvailable()) {
    throw new Error("NATIVE_CPP_BINARY_UNAVAILABLE");
  }
  const binarySha256 = nativeCliBinarySha256();

  const validTris: { packed: number[]; }[] = [];
  for (const tri of triangles) {
    const s0x = Math.fround(tri.s0.x);
    const s0y = Math.fround(tri.s0.y);
    const s0z = Math.fround(tri.s0.z);
    const s1x = Math.fround(tri.s1.x);
    const s1y = Math.fround(tri.s1.y);
    const s1z = Math.fround(tri.s1.z);
    const s2x = Math.fround(tri.s2.x);
    const s2y = Math.fround(tri.s2.y);
    const s2z = Math.fround(tri.s2.z);
    const iw0 = Math.fround(tri.s0.invW);
    const iw1 = Math.fround(tri.s1.invW);
    const iw2 = Math.fround(tri.s2.invW);
    const areaF32 = f32Edge(s0x, s0y, s1x, s1y, s2x, s2y);
    if (!(areaF32 > 1e-9)) continue;
    const ia = Math.fround(1.0 / areaF32);
    if (!Number.isFinite(ia) || ia <= 0 || ia > 1e9) continue;

    validTris.push({
      packed: [
        s0x, s0y, s0z,
        s1x, s1y, s1z,
        s2x, s2y, s2z,
        iw0, iw1, iw2,
        ia,
        tri.s0.color[0] * iw0, tri.s0.color[1] * iw0, tri.s0.color[2] * iw0,
        tri.s1.color[0] * iw1, tri.s1.color[1] * iw1, tri.s1.color[2] * iw1,
        tri.s2.color[0] * iw2, tri.s2.color[1] * iw2, tri.s2.color[2] * iw2,
        0,
      ],
    });
  }

  const count = validTris.length;
  const stride = 23;
  const pixels = fb.width * fb.height;
  const headerSize = 16;
  const packedBytes = count * stride * 8;
  const rgbaBytes = pixels * 4;
  const depthBytes = pixels * 4;

  const input = Buffer.allocUnsafe(headerSize + packedBytes + rgbaBytes + depthBytes);
  input.writeInt32LE(fb.width, 0);
  input.writeInt32LE(fb.height, 4);
  input.writeBigUInt64LE(BigInt(count), 8);

  let offset = headerSize;
  for (const item of validTris) {
    for (let k = 0; k < stride; k++) {
      input.writeDoubleLE(item.packed[k], offset);
      offset += 8;
    }
  }
  Buffer.from(fb.colorBuffer.buffer, fb.colorBuffer.byteOffset, rgbaBytes).copy(input, offset);
  offset += rgbaBytes;
  Buffer.from(fb.depthBuffer.buffer, fb.depthBuffer.byteOffset, depthBytes).copy(input, offset);

  const output = execFileSync(NATIVE_CLI_PATH, [], {
    input,
    maxBuffer: 64 * 1024 * 1024,
    timeout: 30000,
  });

  const status = output.readInt32LE(0);
  if (status !== 0) {
    throw new Error(`NATIVE_RASTER_REJECTED:${status}`);
  }
  const candidates = Number(output.readBigUInt64LE(4));
  const covered = Number(output.readBigUInt64LE(12));
  const shaded = Number(output.readBigUInt64LE(20));
  const outRgbaOffset = 28;
  const outDepthOffset = outRgbaOffset + rgbaBytes;

  output.copy(fb.colorBuffer, 0, outRgbaOffset, outRgbaOffset + rgbaBytes);
  Buffer.from(fb.depthBuffer.buffer, fb.depthBuffer.byteOffset, depthBytes).set(
    output.subarray(outDepthOffset, outDepthOffset + depthBytes)
  );

  return {
    protocol: "are.native-raster.v1",
    backend: "native-cpp",
    binary_sha256: binarySha256,
    workers: 1,
    prepared_triangles: count,
    candidate_samples: candidates,
    covered_samples: covered,
    shaded_samples: shaded,
    compiler: "g++ -std=c++17 -O3 -fno-fast-math -ffp-contract=off",
  };
}

export interface RenderJobInput {
  seed: number;
  pixels: number;
  backend: string;
  repeats?: number;
}

export interface RenderJobResponse {
  image_base64: string;
  image_data_url: string;
  receipt: Record<string, unknown>;
}

export function runRenderJob(input: RenderJobInput): RenderJobResponse {
  const seed = Number(input.seed);
  if (!Number.isInteger(seed) || seed < 0 || seed >= 2 ** 31) {
    throw new Error("SEED_INVALID");
  }
  const pixels = Number(input.pixels);
  if (pixels !== 64 && pixels !== 128 && pixels !== 256) {
    throw new Error("PIXELS_INVALID");
  }
  const backend = input.backend as RenderBackend;
  if (!BACKENDS.includes(backend)) {
    throw new Error("BACKEND_INVALID");
  }
  const repeats = input.repeats ?? 3;
  if (!Number.isInteger(repeats) || repeats < 2 || repeats > 5) {
    throw new Error("REPEAT_BUDGET_INVALID");
  }

  const rings = 10;
  const segments = 20;
  const job = {
    protocol: "are.aurion.offline-render-job.v1",
    authority: "offline-read-only",
    description: "Phase-4 CI fixture: seeded procedural mesh, batch-first-v1 tiles-plan backend, bands/tiles/native-cpp comparisons",
    fixture: {
      kind: "procedural",
      fixture_id: "gradio_cpu_seedmesh",
      seed,
      rings,
      segments,
    },
    camera: DEFAULT_CAMERA,
    render: {
      pixels,
      repeats,
      backend,
    },
    budget: {
      deadline_seconds: 90,
      cpu_seconds: 90,
      memory_mb: 2048,
    },
  };

  const jobSha256 = sha256Hex(canonicalJson(job));
  const { vertices, faces } = buildProceduralMesh(seed, rings, segments);
  const clipPos = cameraTransform(vertices, DEFAULT_CAMERA);
  const orientedFaces = orientDoubleSided(clipPos, faces);
  const clipVerts: ClipVertex[] = clipPos.map((pos) => ({ pos, color: FLAT_COLOR }));

  const fb = new Framebuffer(pixels, pixels);
  const samples: { wall_ms: number; cpu_ms: number }[] = [];
  const digests: string[] = [];
  const coveredList: number[] = [];
  let surfacePlan: Record<string, unknown> | null = null;
  let nativeReceipt: Record<string, unknown> | null = null;
  let rasterLearningReceipt: LearningReceipt | null = null;

  const learner = configuredLearner();
  const implHash = implementationId(__filename);

  const totalCpuStart = process.cpuUsage();

  for (let r = 0; r < repeats; r++) {
    fb.clear(16, 25, 38, 255, 1.0);
    const tPrep0 = process.hrtime.bigint();
    const c0 = process.cpuUsage();
    const prepared = prepareTriangles(clipVerts, orientedFaces, pixels, pixels);
    const prepNs = Number(process.hrtime.bigint() - tPrep0);

    let servedRasterNs = 0;
    if (learner) {
      if (backend === "native-cpp") {
        const key = scopeKey({
          stage: "raster",
          implementation: implHash,
          backend,
          variant: null,
          width: bucket(pixels),
          height: bucket(pixels),
          triangles: bucket(prepared.length),
          tile: 32,
          workers: 1,
        });
        const { result, receipt } = learner.execute(key, () => rasterizeNativeCpp(fb, prepared));
        nativeReceipt = result;
        rasterLearningReceipt = receipt;
        servedRasterNs = receipt.reference_ns ?? 0;
      } else {
        const variant = backend === "tiles" ? "batch-first" : "double-tile";
        const key = scopeKey({
          stage: "raster",
          implementation: implHash,
          backend,
          variant,
          width: bucket(pixels),
          height: bucket(pixels),
          triangles: bucket(prepared.length),
          tile: 32,
          workers: 1,
        });
        const { result: servedOutcome, receipt } = learner.execute(
          key,
          (alternative) => {
            const target = fb.clone();
            let plan: Record<string, unknown> | null = null;
            if (backend === "tiles") {
              const chosenBackend: RenderBackend = alternative ? "tiles-plan" : "tiles";
              plan = rasterizePrepared(target, prepared, chosenBackend, 32);
            } else {
              const tile = alternative ? 16 : 32;
              plan = rasterizePrepared(target, prepared, backend, tile);
            }
            return { fb: target, surfacePlan: plan };
          },
          (out) => out.fb.stateSha256(),
          (out) => {
            fb.colorBuffer.set(out.fb.colorBuffer);
            fb.depthBuffer.set(out.fb.depthBuffer);
          }
        );
        surfacePlan = servedOutcome.surfacePlan;
        rasterLearningReceipt = receipt;
        servedRasterNs =
          (receipt.served === "candidate" ? receipt.candidate_ns : receipt.reference_ns) ?? 0;
      }
    } else if (backend === "native-cpp") {
      const tNat0 = process.hrtime.bigint();
      nativeReceipt = rasterizeNativeCpp(fb, prepared);
      servedRasterNs = Number(process.hrtime.bigint() - tNat0);
    } else {
      const tRas0 = process.hrtime.bigint();
      surfacePlan = rasterizePrepared(fb, prepared, backend, 32);
      servedRasterNs = Number(process.hrtime.bigint() - tRas0);
    }

    const cDelta = process.cpuUsage(c0);
    const wallMs = (prepNs + servedRasterNs) / 1e6;
    const cpuMs = (cDelta.user + cDelta.system) / 1000;
    samples.push({
      wall_ms: Math.round(wallMs * 1000) / 1000,
      cpu_ms: Math.round(cpuMs * 1000) / 1000,
    });
    digests.push(fb.stateSha256());
    coveredList.push(fb.coveredPixels());
  }

  const uniqueDigests = new Set(digests);
  const maxCovered = Math.max(...coveredList);
  if (uniqueDigests.size !== 1 || maxCovered <= 0) {
    throw new Error("REPLAY_IMAGE_HASH_MISMATCH_OR_EMPTY");
  }

  const bmpBytes = fb.toBmpBytesWithLearning();
  const imageSha = sha256Hex(bmpBytes);
  const sortedWall = [...samples].map((s) => s.wall_ms).sort((a, b) => a - b);
  const medianWallMs = sortedWall[Math.floor(sortedWall.length / 2)];
  const totalCpuDelta = process.cpuUsage(totalCpuStart);
  const cpuSecondsTotal = Math.round(((totalCpuDelta.user + totalCpuDelta.system) / 1e6) * 1000) / 1000;

  const outcome: Record<string, unknown> = {
    replay_hash_sha256: digests[0],
    repeat_byte_identical: true,
    covered_pixels: coveredList[0],
    pixels,
    repeats,
    median_wall_ms: medianWallMs,
    samples,
    image_bmp_sha256: imageSha,
    image_file: "gradio_cpu_seedmesh_ARE.bmp",
    peak_rss_bytes: process.memoryUsage().rss,
    cpu_seconds_total: cpuSecondsTotal,
    pipeline:
      backend === "native-cpp"
        ? "ARE native-cpp C++17 (are::raster::draw) / flat color / geometry only"
        : `ARE ${backend} CPU / flat color / geometry only (Node.js runtime)`,
    texture_pbr_equivalence: false,
    raster_learning: rasterLearningReceipt,
    export_learning: fb.lastExportLearningReceipt,
    fixture: {
      kind: "procedural",
      seed,
      rings,
      segments,
      mesh_sha256: meshDigest(vertices, faces),
      vertices: vertices.length / 3,
      triangles: faces.length / 3,
    },
  };
  if (surfacePlan !== null) {
    outcome.surface_plan = surfacePlan;
  }
  if (nativeReceipt !== null) {
    outcome.native_raster = nativeReceipt;
  }

  const receiptBody: Record<string, unknown> = {
    protocol: "are.aurion.offline-render-receipt.v2",
    authority: "offline-read-only",
    job_sha256: jobSha256,
    repo_revision: process.env.GITHUB_SHA || "local",
    node: process.version,
    os: `${os.platform()} ${os.release()} ${os.arch()}`,
    gpu_required: false,
    pbr_or_aurion_renderer_equivalence: "NOT_ESTABLISHED",
    budget: job.budget,
    outcome,
    errors: [],
    budget_compliance: {
      deadline_ok: medianWallMs <= job.budget.deadline_seconds * 1000,
      memory_ok: process.memoryUsage().rss <= job.budget.memory_mb * 1024 * 1024,
      cpu_ok: cpuSecondsTotal <= job.budget.cpu_seconds * 2,
    },
  };
  receiptBody.receipt_sha256 = sha256Hex(canonicalJson(receiptBody));

  const imageBase64 = bmpBytes.toString("base64");
  return {
    image_base64: imageBase64,
    image_data_url: `data:image/bmp;base64,${imageBase64}`,
    receipt: receiptBody,
  };
}
