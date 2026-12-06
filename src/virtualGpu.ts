import os from "node:os";
import { Framebuffer, prepareTriangles, rasterizePrepared } from "./cpuRasterizer.ts";

export interface TensorPayload {
  __tensor__: true;
  shape: number[];
  dtype: string;
  data_b64: string;
}

export class VirtualGPU {
  private static instance: VirtualGPU | null = null;

  readonly name = "Virtual-Software-GPU (SIMT-CPU Architecture)";
  readonly warpSize = 32;
  readonly totalGlobalMemBytes = 4 * 1024 * 1024 * 1024;
  readonly numSms: number;
  kernelsLaunched = 0;
  drawCalls = 0;
  totalFlops = 0;

  private constructor() {
    this.numSms = Math.max(1, os.cpus().length || 4);
  }

  static getCurrentDevice(): VirtualGPU {
    if (!VirtualGPU.instance) {
      VirtualGPU.instance = new VirtualGPU();
    }
    return VirtualGPU.instance;
  }

  getDeviceInfo(): Record<string, unknown> {
    const mem = process.memoryUsage();
    const vramTotalMb = this.totalGlobalMemBytes / (1024 * 1024);
    const allocatedMb = Math.round((mem.heapUsed / (1024 * 1024)) * 100) / 100;
    return {
      name: this.name,
      sm_count: this.numSms,
      warp_size: this.warpSize,
      total_vram_mb: vramTotalMb,
      telemetry: {
        device_name: this.name,
        streaming_multiprocessors: this.numSms,
        vram_total_mb: vramTotalMb,
        vram_allocated_mb: allocatedMb,
        vram_peak_mb: Math.round((mem.rss / (1024 * 1024)) * 100) / 100,
        kernels_launched: this.kernelsLaunched,
        draw_calls: this.drawCalls,
        total_estimated_gflops: this.totalFlops / 1e9,
      },
    };
  }
}

interface DecodedMatrix {
  data: Float32Array;
  shape: number[];
}

function decodeTensor(input: unknown): DecodedMatrix {
  if (input && typeof input === "object" && "__tensor__" in input) {
    const payload = input as TensorPayload;
    const raw = Buffer.from(payload.data_b64, "base64");
    const count = raw.byteLength / 4;
    const data = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      data[i] = raw.readFloatLE(i * 4);
    }
    return { data, shape: payload.shape };
  }
  if (Array.isArray(input)) {
    if (input.length > 0 && Array.isArray(input[0])) {
      const rows = input.length;
      const cols = (input[0] as unknown[]).length;
      const data = new Float32Array(rows * cols);
      for (let r = 0; r < rows; r++) {
        const row = input[r] as number[];
        if (!Array.isArray(row) || row.length !== cols) {
          throw new Error("MATRIX_SHAPE_INVALID");
        }
        for (let c = 0; c < cols; c++) {
          data[r * cols + c] = Number(row[c]);
        }
      }
      return { data, shape: [rows, cols] };
    }
    const data = new Float32Array(input.map((x) => Number(x)));
    return { data, shape: [input.length] };
  }
  throw new Error("TENSOR_INPUT_INVALID");
}

function encodeTensor(data: Float32Array, shape: number[]): TensorPayload {
  const buf = Buffer.allocUnsafe(data.length * 4);
  for (let i = 0; i < data.length; i++) {
    buf.writeFloatLE(data[i], i * 4);
  }
  return {
    __tensor__: true,
    shape,
    dtype: "float32",
    data_b64: buf.toString("base64"),
  };
}

function mat4LookAt(eye: number[], target: number[], up: number[]): Float32Array {
  let fx = target[0] - eye[0];
  let fy = target[1] - eye[1];
  let fz = target[2] - eye[2];
  const fLen = Math.hypot(fx, fy, fz) || 1;
  fx /= fLen;
  fy /= fLen;
  fz /= fLen;

  let ux = up[0];
  let uy = up[1];
  let uz = up[2];
  const uLen = Math.hypot(ux, uy, uz) || 1;
  ux /= uLen;
  uy /= uLen;
  uz /= uLen;

  let sx = fy * uz - fz * uy;
  let sy = fz * ux - fx * uz;
  let sz = fx * uy - fy * ux;
  const sLen = Math.hypot(sx, sy, sz) || 1;
  sx /= sLen;
  sy /= sLen;
  sz /= sLen;

  const vx = sy * fz - sz * fy;
  const vy = sz * fx - sx * fz;
  const vz = sx * fy - sy * fx;

  const m = new Float32Array(16);
  m[0] = sx;
  m[1] = sy;
  m[2] = sz;
  m[3] = -(sx * eye[0] + sy * eye[1] + sz * eye[2]);
  m[4] = vx;
  m[5] = vy;
  m[6] = vz;
  m[7] = -(vx * eye[0] + vy * eye[1] + vz * eye[2]);
  m[8] = -fx;
  m[9] = -fy;
  m[10] = -fz;
  m[11] = fx * eye[0] + fy * eye[1] + fz * eye[2];
  m[15] = 1;
  return m;
}

function mat4Perspective(fovRad: number, aspect: number, near: number, far: number): Float32Array {
  const tanHalf = Math.tan(fovRad / 2);
  const m = new Float32Array(16);
  m[0] = 1 / (aspect * tanHalf);
  m[5] = 1 / tanHalf;
  m[10] = -(far + near) / (far - near);
  m[11] = -(2 * far * near) / (far - near);
  m[14] = -1;
  return m;
}

function mulMat4Vec4(m: Float32Array, v: [number, number, number, number]): { x: number; y: number; z: number; w: number } {
  return {
    x: m[0] * v[0] + m[1] * v[1] + m[2] * v[2] + m[3] * v[3],
    y: m[4] * v[0] + m[5] * v[1] + m[6] * v[2] + m[7] * v[3],
    z: m[8] * v[0] + m[9] * v[1] + m[10] * v[2] + m[11] * v[3],
    w: m[12] * v[0] + m[13] * v[1] + m[14] * v[2] + m[15] * v[3],
  };
}

function mulMat4(a: Float32Array, b: Float32Array): Float32Array {
  const out = new Float32Array(16);
  for (let r = 0; r < 4; r++) {
    for (let c = 0; c < 4; c++) {
      out[r * 4 + c] =
        a[r * 4 + 0] * b[0 * 4 + c] +
        a[r * 4 + 1] * b[1 * 4 + c] +
        a[r * 4 + 2] * b[2 * 4 + c] +
        a[r * 4 + 3] * b[3 * 4 + c];
    }
  }
  return out;
}

export class GPUCommandDispatcher {
  private readonly device = VirtualGPU.getCurrentDevice();

  handleRequest(method: string, params: Record<string, unknown>): Record<string, unknown> {
    switch (method) {
      case "device_info":
        return this.device.getDeviceInfo();
      case "gemm":
        return this.opGemm(params);
      case "activation":
        return this.opActivation(params);
      case "vector_add":
        return this.opVectorAdd(params);
      case "render_mesh":
        return this.opRenderMesh(params);
      case "physics_step":
        return this.opPhysicsStep(params);
      case "boids_swarm":
        return this.opBoidsSwarm(params);
      default:
        throw new Error(`UNKNOWN_METHOD:${method}`);
    }
  }

  private opGemm(params: Record<string, unknown>): Record<string, unknown> {
    const a = decodeTensor(params.a);
    const b = decodeTensor(params.b);
    if (a.shape.length !== 2 || b.shape.length !== 2 || a.shape[1] !== b.shape[0]) {
      throw new Error("GEMM_SHAPE_MISMATCH");
    }
    const [m, k] = a.shape;
    const n = b.shape[1];
    if (m * n > 262144 || k > 1024) {
      throw new Error("GEMM_BUDGET_EXCEEDED");
    }
    const out = new Float32Array(m * n);
    for (let i = 0; i < m; i++) {
      for (let j = 0; j < n; j++) {
        let sum = 0;
        for (let p = 0; p < k; p++) {
          sum += a.data[i * k + p] * b.data[p * n + j];
        }
        out[i * n + j] = sum;
      }
    }
    this.device.kernelsLaunched += 1;
    this.device.totalFlops += 2 * m * n * k;
    return { result: encodeTensor(out, [m, n]) };
  }

  private opActivation(params: Record<string, unknown>): Record<string, unknown> {
    const x = decodeTensor(params.x);
    const actType = String(params.type ?? "relu").toLowerCase();
    const out = new Float32Array(x.data.length);
    if (actType === "relu") {
      for (let i = 0; i < x.data.length; i++) {
        out[i] = x.data[i] > 0 ? x.data[i] : 0;
      }
    } else if (actType === "gelu") {
      const k = Math.sqrt(2 / Math.PI);
      for (let i = 0; i < x.data.length; i++) {
        const v = x.data[i];
        out[i] = 0.5 * v * (1 + Math.tanh(k * (v + 0.044715 * v * v * v)));
      }
    } else {
      throw new Error(`UNSUPPORTED_ACTIVATION:${actType}`);
    }
    this.device.kernelsLaunched += 1;
    this.device.totalFlops += x.data.length * (actType === "gelu" ? 8 : 1);
    return { result: encodeTensor(out, x.shape) };
  }

  private opVectorAdd(params: Record<string, unknown>): Record<string, unknown> {
    const a = decodeTensor(params.a);
    const b = decodeTensor(params.b);
    if (a.data.length !== b.data.length) {
      throw new Error("VECTOR_ADD_SHAPE_MISMATCH");
    }
    const out = new Float32Array(a.data.length);
    for (let i = 0; i < a.data.length; i++) {
      out[i] = a.data[i] + b.data[i];
    }
    this.device.kernelsLaunched += 1;
    this.device.totalFlops += a.data.length;
    return { result: encodeTensor(out, a.shape) };
  }

  private opRenderMesh(params: Record<string, unknown>): Record<string, unknown> {
    const width = Math.max(16, Math.min(512, Number(params.width ?? 256)));
    const height = Math.max(16, Math.min(512, Number(params.height ?? 256)));
    const vertsRaw = Array.isArray(params.vertices) ? (params.vertices as Record<string, unknown>[]) : [];
    const indicesRaw = Array.isArray(params.indices) ? (params.indices as number[][]) : [];
    const bg = Array.isArray(params.clear_color) ? (params.clear_color as number[]) : [20, 25, 35];

    const cam = (params.camera as Record<string, unknown>) ?? {};
    const eye = Array.isArray(cam.eye) ? (cam.eye as number[]) : [0, 0, 3];
    const target = Array.isArray(cam.target) ? (cam.target as number[]) : [0, 0, 0];
    const up = Array.isArray(cam.up) ? (cam.up as number[]) : [0, 1, 0];
    const fov = ((Number(cam.fov ?? 45)) * Math.PI) / 180;

    const view = mat4LookAt(eye, target, up);
    const proj = mat4Perspective(fov, width / height, 0.1, 100);
    const vp = mulMat4(proj, view);

    const lightDirRaw = Array.isArray(params.light_dir) ? (params.light_dir as number[]) : [1, 1.5, 2];
    const lLen = Math.hypot(lightDirRaw[0], lightDirRaw[1], lightDirRaw[2]) || 1;
    const lx = lightDirRaw[0] / lLen;
    const ly = lightDirRaw[1] / lLen;
    const lz = lightDirRaw[2] / lLen;
    const diffuseColor = Array.isArray(params.diffuse_color)
      ? (params.diffuse_color as number[])
      : [0.2, 0.7, 0.9];

    const clipVerts = vertsRaw.map((v) => {
      const p = Array.isArray(v.pos) ? (v.pos as number[]) : [0, 0, 0];
      const n = Array.isArray(v.norm) ? (v.norm as number[]) : [0, 0, 1];
      const c = Array.isArray(v.color) ? (v.color as number[]) : [1, 1, 1];
      const nLen = Math.hypot(n[0], n[1], n[2]) || 1;
      const ndotl = Math.max(0, (n[0] / nLen) * lx + (n[1] / nLen) * ly + (n[2] / nLen) * lz);
      const shaded: [number, number, number] = [
        Math.min(1, (0.2 + 0.8 * ndotl) * diffuseColor[0] * c[0]),
        Math.min(1, (0.2 + 0.8 * ndotl) * diffuseColor[1] * c[1]),
        Math.min(1, (0.2 + 0.8 * ndotl) * diffuseColor[2] * c[2]),
      ];
      return {
        pos: mulMat4Vec4(vp, [p[0], p[1], p[2], 1]),
        color: shaded,
      };
    });

    const faces = new Int32Array(indicesRaw.length * 3);
    for (let i = 0; i < indicesRaw.length; i++) {
      faces[i * 3] = Number(indicesRaw[i][0]);
      faces[i * 3 + 1] = Number(indicesRaw[i][1]);
      faces[i * 3 + 2] = Number(indicesRaw[i][2]);
    }

    const fb = new Framebuffer(width, height);
    fb.clear(bg[0] ?? 20, bg[1] ?? 25, bg[2] ?? 35, 255, 1.0);
    const prepared = prepareTriangles(clipVerts, faces, width, height);
    rasterizePrepared(fb, prepared, "tiles", 32);
    this.device.drawCalls += 1;

    return {
      width,
      height,
      format: "bmp",
      image_b64: fb.toBmpBytes().toString("base64"),
    };
  }

  private opPhysicsStep(params: Record<string, unknown>): Record<string, unknown> {
    const pos = decodeTensor(params.positions);
    const vel = decodeTensor(params.velocities);
    if (pos.shape.length !== 2 || vel.shape.length !== 2 || pos.data.length !== vel.data.length) {
      throw new Error("PHYSICS_SHAPE_MISMATCH");
    }
    const dt = Number(params.dt ?? 0.016);
    const bounds = Array.isArray(params.world_bounds)
      ? (params.world_bounds as number[])
      : [-500, 500, -500, 500, 0, 200];
    const newPos = new Float32Array(pos.data.length);
    const newVel = new Float32Array(vel.data);
    const entities = pos.shape[0];
    for (let i = 0; i < entities; i++) {
      for (let axis = 0; axis < 3; axis++) {
        const idx = i * 3 + axis;
        let p = pos.data[idx] + newVel[idx] * dt;
        const bMin = bounds[axis * 2];
        const bMax = bounds[axis * 2 + 1];
        if (p < bMin) {
          p = bMin;
          newVel[idx] *= -0.8;
        } else if (p > bMax) {
          p = bMax;
          newVel[idx] *= -0.8;
        }
        newPos[idx] = p;
      }
    }
    this.device.kernelsLaunched += 1;
    return {
      positions: encodeTensor(newPos, pos.shape),
      velocities: encodeTensor(newVel, vel.shape),
    };
  }

  private opBoidsSwarm(params: Record<string, unknown>): Record<string, unknown> {
    const pos = decodeTensor(params.positions);
    const vel = decodeTensor(params.velocities);
    if (pos.shape.length !== 2 || vel.shape.length !== 2 || pos.data.length !== vel.data.length) {
      throw new Error("BOIDS_SHAPE_MISMATCH");
    }
    const dt = Number(params.dt ?? 0.033);
    const maxSpeed = Number(params.max_speed ?? 10.0);
    const n = pos.shape[0];
    let cx = 0;
    let cy = 0;
    let cz = 0;
    for (let i = 0; i < n; i++) {
      cx += pos.data[i * 3];
      cy += pos.data[i * 3 + 1];
      cz += pos.data[i * 3 + 2];
    }
    cx /= Math.max(1, n);
    cy /= Math.max(1, n);
    cz /= Math.max(1, n);

    const newPos = new Float32Array(pos.data.length);
    const newVel = new Float32Array(vel.data.length);
    for (let i = 0; i < n; i++) {
      const dx = cx - pos.data[i * 3];
      const dy = cy - pos.data[i * 3 + 1];
      const dz = cz - pos.data[i * 3 + 2];
      const dist = Math.hypot(dx, dy, dz) + 1e-5;
      let vx = vel.data[i * 3] + (dx / dist) * 2.0 * dt;
      let vy = vel.data[i * 3 + 1] + (dy / dist) * 2.0 * dt;
      let vz = vel.data[i * 3 + 2] + (dz / dist) * 2.0 * dt;
      const speed = Math.hypot(vx, vy, vz) + 1e-5;
      if (speed > maxSpeed) {
        vx = (vx / speed) * maxSpeed;
        vy = (vy / speed) * maxSpeed;
        vz = (vz / speed) * maxSpeed;
      }
      newVel[i * 3] = vx;
      newVel[i * 3 + 1] = vy;
      newVel[i * 3 + 2] = vz;
      newPos[i * 3] = pos.data[i * 3] + vx * dt;
      newPos[i * 3 + 1] = pos.data[i * 3 + 1] + vy * dt;
      newPos[i * 3 + 2] = pos.data[i * 3 + 2] + vz * dt;
    }
    this.device.kernelsLaunched += 1;
    return {
      positions: encodeTensor(newPos, pos.shape),
      velocities: encodeTensor(newVel, vel.shape),
    };
  }
}
