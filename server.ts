import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import express from "express";
import type { NextFunction, Request, Response } from "express";
import { BACKENDS, TEST_PRESETS, isNativeCppAvailable, runRenderJob } from "./src/cpuRasterizer.ts";
import { configuredLearner, implementationId, summarizeLearningProfiles } from "./src/learning.ts";
import { getProceduralArenaGlb, isValidArenaAssetAlias } from "./src/proceduralGlb.ts";
import { GPUCommandDispatcher, VirtualGPU } from "./src/virtualGpu.ts";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 3000;
const HOST = "0.0.0.0";

const app = express();
app.use(express.json({ limit: "2mb" }));

const dispatcher = new GPUCommandDispatcher();

function optionalBearerAuth(req: Request, res: Response, next: NextFunction): void {
  const configured = process.env.SOFTWAREGPU_AUTH_TOKEN || "";
  if (!configured) {
    next();
    return;
  }
  const header = req.header("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  const a = Buffer.from(token);
  const b = Buffer.from(configured);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    res.status(401).json({ error: "UNAUTHORIZED" });
    return;
  }
  next();
}

// Health & VirtualGPU telemetry endpoints
app.get(["/health", "/status", "/api/v1/status"], (_req, res) => {
  res.json({
    status: "healthy",
    gpu: VirtualGPU.getCurrentDevice().getDeviceInfo(),
  });
});

// CPU-Testlabor preset & fixture catalog
app.get("/api/v1/presets", (_req, res) => {
  let fixture: Record<string, unknown> | null = null;
  const fixturePath = path.join(__dirname, "fixtures", "aurion", "phase4_offline", "job.example.json");
  try {
    if (fs.existsSync(fixturePath)) {
      fixture = JSON.parse(fs.readFileSync(fixturePath, "utf-8"));
    }
  } catch {
    fixture = null;
  }
  res.json({
    presets: TEST_PRESETS,
    backends: BACKENDS,
    pixels_options: [64, 128, 256],
    native_cpp_available: isNativeCppAvailable(),
    fixture,
  });
});

// CPU-Testlabor render job (real CPU rasterizer, 3-repeat SHA-256 verification)
app.post("/api/v1/render-job", (req, res) => {
  try {
    const { seed = 686, pixels = 64, backend = "tiles" } = req.body ?? {};
    const result = runRenderJob({ seed, pixels, backend, repeats: 3 });
    res.json({ success: true, ...result });
  } catch (err) {
    const message = err instanceof Error ? err.message : "RENDER_FAILED";
    const status =
      message.endsWith("_INVALID") || message.endsWith("_UNSUPPORTED") ? 400 : 422;
    res.status(status).json({ success: false, error: message });
  }
});

// Evidence catalog (read-only JSON receipts committed in /evidence)
app.get("/api/v1/evidence", (_req, res) => {
  const catalogPath = path.join(__dirname, "evidence", "test-series-catalog-v1.json");
  const leaderboardPath = path.join(__dirname, "evidence", "autoloop-accepted-leaderboard-v1.json");
  const readSafe = (file: string) => {
    try {
      return fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, "utf-8")) : null;
    } catch {
      return null;
    }
  };
  res.json({
    catalog: readSafe(catalogPath),
    leaderboard: readSafe(leaderboardPath),
  });
});

function annotateLearningProfiles(profiles: Record<string, unknown>[]): Record<string, unknown>[] {
  const currentRasterImpl = implementationId(path.join(__dirname, "src", "cpuRasterizer.ts"));
  const annotated = profiles.map((profile) => {
    const scope = (profile.scope || {}) as Record<string, unknown>;
    const impl = typeof scope.implementation === "string" ? scope.implementation : "";
    const isCurrent = impl === currentRasterImpl;
    return {
      ...profile,
      is_current: isCurrent,
    };
  });
  annotated.sort((a, b) => Number(Boolean(b.is_current)) - Number(Boolean(a.is_current)));
  return annotated;
}

// Live SQLite learning weights & measurement samples
app.get("/api/v1/learning/status", (_req, res) => {
  const learner = configuredLearner();
  if (!learner) {
    res.json({ enabled: false, database: null, profiles: [], summary: summarizeLearningProfiles([]) });
    return;
  }
  const profiles = annotateLearningProfiles(learner.status());
  res.json({
    enabled: true,
    apply_only: learner.applyOnly,
    database: learner.dbPath,
    profiles,
    summary: summarizeLearningProfiles(profiles),
  });
});

app.post("/api/v1/learning/stabilize", (req, res) => {
  try {
    const seed = Number(req.body?.seed ?? 686);
    const pixels = Number(req.body?.pixels ?? 64);
    const roundsRaw = Number(req.body?.rounds ?? 2);
    const rounds = Number.isInteger(roundsRaw) && roundsRaw >= 1 && roundsRaw <= 3 ? roundsRaw : 2;
    if (!Number.isInteger(seed) || seed < 0 || seed >= 2 ** 31) {
      res.status(400).json({ success: false, error: "SEED_INVALID" });
      return;
    }
    if (pixels !== 64 && pixels !== 128 && pixels !== 256) {
      res.status(400).json({ success: false, error: "PIXELS_INVALID" });
      return;
    }

    const activeBackends = BACKENDS.filter(
      (b) => b !== "native-cpp" || isNativeCppAvailable()
    );
    const results: Record<string, unknown>[] = [];
    for (const backend of activeBackends) {
      let lastOutcome: Record<string, unknown> | null = null;
      for (let round = 0; round < rounds; round++) {
        const jobResult = runRenderJob({ seed, pixels, backend, repeats: 3 });
        lastOutcome = jobResult.receipt.outcome as Record<string, unknown>;
      }
      if (lastOutcome) {
        results.push({
          backend,
          pixels,
          seed,
          rounds,
          median_wall_ms: lastOutcome.median_wall_ms,
          replay_hash_sha256: lastOutcome.replay_hash_sha256,
          covered_pixels: lastOutcome.covered_pixels,
          raster_learning: lastOutcome.raster_learning,
          export_learning: lastOutcome.export_learning,
        });
      }
    }

    const learner = configuredLearner();
    const profiles = learner ? annotateLearningProfiles(learner.status()) : [];
    res.json({
      success: true,
      enabled: Boolean(learner),
      apply_only: learner ? learner.applyOnly : false,
      database: learner ? learner.dbPath : null,
      results,
      profiles,
      summary: summarizeLearningProfiles(profiles),
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "STABILIZE_FAILED";
    res.status(422).json({ success: false, error: message });
  }
});

app.get("/api/v1/learning/samples", (req, res) => {
  const learner = configuredLearner();
  if (!learner) {
    res.json({ enabled: false, samples: [] });
    return;
  }
  const limit = Number(req.query.limit ?? 25);
  res.json({
    enabled: true,
    samples: learner.samples(Number.isFinite(limit) ? limit : 25),
  });
});

// VirtualGPU HTTP compute/graphics/game API routes
const apiMethods: Record<string, string> = {
  "/api/v1/compute/gemm": "gemm",
  "/api/v1/compute/activation": "activation",
  "/api/v1/compute/vector_add": "vector_add",
  "/api/v1/graphics/render": "render_mesh",
  "/api/v1/game/physics": "physics_step",
  "/api/v1/game/boids": "boids_swarm",
};

for (const [route, method] of Object.entries(apiMethods)) {
  app.post(route, optionalBearerAuth, (req, res) => {
    try {
      const data = dispatcher.handleRequest(method, (req.body ?? {}) as Record<string, unknown>);
      res.json({ success: true, data });
    } catch (err) {
      const msg = err instanceof Error ? err.message : "COMPUTE_FAILED";
      res.status(400).json({ error: msg });
    }
  });
}

// JSON-RPC 2.0 endpoint
app.post("/rpc", optionalBearerAuth, (req, res) => {
  const doc = req.body ?? {};
  if (doc.jsonrpc !== "2.0") {
    res.status(400).json({ error: "JSONRPC_VERSION_INVALID" });
    return;
  }
  const method = String(doc.method || "");
  try {
    const result = dispatcher.handleRequest(method, (doc.params ?? {}) as Record<string, unknown>);
    res.json({ jsonrpc: "2.0", result, id: doc.id ?? null });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "RPC_FAILED";
    res.status(422).json({ jsonrpc: "2.0", error: { code: -32000, message: msg }, id: doc.id ?? null });
  }
});

// Gradio-compatible /config probe route (supports clients/node/bin/are-gradio.mjs)
app.get("/config", (_req, res) => {
  res.json({
    version: "node-migrated",
    components: [
      { id: 1, type: "dropdown", label: "Testvorlage" },
      { id: 2, type: "number", label: "Testmuster-Nummer" },
      { id: 3, type: "dropdown", label: "Bildgröße in Pixeln" },
      { id: 4, type: "dropdown", label: "CPU-Berechnungsweg" },
      { id: 5, type: "image", label: "Tatsächlich auf CPU gerendertes Bild" },
      { id: 6, type: "json", label: "Original-Worker-Receipt" },
    ],
    dependencies: [{ id: 0, targets: [1] }],
  });
});

// Serve existing Three.js Reference Arena at /arena and /reference_arena
const arenaDir = path.join(__dirname, "reference_arena");
app.get(["/arena/assets/:file", "/reference_arena/assets/:file"], (req, res, next) => {
  const file = String(req.params.file || "");
  if (!file.endsWith(".glb")) {
    next();
    return;
  }
  const diskPath = path.join(arenaDir, "assets", path.basename(file));
  if (fs.existsSync(diskPath)) {
    res.type("model/gltf-binary").sendFile(diskPath);
    return;
  }
  const alias = file.slice(0, -4);
  if (!isValidArenaAssetAlias(alias)) {
    res.status(404).json({ error: "ASSET_NOT_FOUND" });
    return;
  }
  const glb = getProceduralArenaGlb(alias);
  res.setHeader("Content-Type", "model/gltf-binary");
  res.setHeader("Cache-Control", "public, max-age=3600");
  res.send(glb);
});
app.use("/arena", express.static(arenaDir));
app.use("/reference_arena", express.static(arenaDir));

// Serve migrated CPU-Testlabor web UI at /
const publicDir = path.join(__dirname, "public");
app.use(express.static(publicDir));

app.get("/", (_req, res) => {
  res.sendFile(path.join(publicDir, "index.html"));
});

app.listen(PORT, HOST, () => {
  console.log(`ARE SoftwareGPU server listening on http://${HOST}:${PORT}`);
});
