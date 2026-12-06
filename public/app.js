const presetSelect = document.getElementById("preset");
const seedInput = document.getElementById("seed");
const pixelsSelect = document.getElementById("pixels");
const backendSelect = document.getElementById("backend");
const runBtn = document.getElementById("run-btn");
const statusMsg = document.getElementById("status-msg");
const renderImg = document.getElementById("render-img");
const imagePlaceholder = document.getElementById("image-placeholder");
const imageMeta = document.getElementById("image-meta");
const receiptJson = document.getElementById("receipt-json");
const gpuSummary = document.getElementById("gpu-summary");
const testGemmBtn = document.getElementById("test-gemm-btn");
const testRenderBtn = document.getElementById("test-render-btn");
const apiResult = document.getElementById("api-result");

let presets = [];

async function init() {
  try {
    const [presetsRes, healthRes] = await Promise.all([
      fetch("/api/v1/presets"),
      fetch("/health"),
    ]);
    const presetsData = await presetsRes.json();
    presets = presetsData.presets || [];

    presetSelect.innerHTML = "";
    for (const p of presets) {
      if (p.backend === "native-cpp" && !presetsData.native_cpp_available) continue;
      const opt = document.createElement("option");
      opt.value = p.id;
      opt.textContent = p.label;
      presetSelect.appendChild(opt);
    }
    if (presets.length > 0) {
      applyPreset(presets[0]);
    }

    const nativeOpt = backendSelect.querySelector('option[value="native-cpp"]');
    if (nativeOpt && !presetsData.native_cpp_available) {
      nativeOpt.disabled = true;
      nativeOpt.textContent = "native-cpp (nicht kompiliert)";
    }

    const health = await healthRes.json();
    const gpu = health.gpu || {};
    gpuSummary.textContent = `${gpu.name || "VirtualGPU"} · ${gpu.sm_count || "?"} SMs · Warp ${gpu.warp_size || 32} · ${gpu.total_vram_mb || 4096} MB VRAM`;
  } catch (err) {
    gpuSummary.textContent = "VirtualGPU-Status konnte nicht geladen werden.";
    console.error(err);
  }
}

function applyPreset(preset) {
  if (!preset) return;
  seedInput.value = String(preset.seed);
  pixelsSelect.value = String(preset.pixels);
  backendSelect.value = preset.backend;
}

presetSelect.addEventListener("change", () => {
  const found = presets.find((p) => p.id === presetSelect.value);
  applyPreset(found);
});

async function runTest() {
  runBtn.disabled = true;
  statusMsg.classList.remove("error");
  statusMsg.innerHTML = "<strong>Rendering …</strong> Führe 3 Wiederholungen mit SHA-256-Abgleich aus.";

  try {
    const res = await fetch("/api/v1/render-job", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        seed: Number(seedInput.value),
        pixels: Number(pixelsSelect.value),
        backend: backendSelect.value,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }

    const outcome = data.receipt.outcome;
    renderImg.src = data.image_data_url;
    renderImg.hidden = false;
    imagePlaceholder.hidden = true;
    imageMeta.textContent = `${outcome.pixels}×${outcome.pixels} px · ${outcome.median_wall_ms} ms Median`;
    receiptJson.textContent = JSON.stringify(data.receipt, null, 2);

    statusMsg.innerHTML =
      `<strong>Bestanden:</strong> Der echte CPU-Renderer (${backendSelect.value}) hat das Bild erzeugt. ` +
      `Drei Wiederholungen waren byteidentisch; ${outcome.covered_pixels} Pixel wurden belegt. ` +
      `Details findest du unter »Technische Prüfdaten«.`;
  } catch (err) {
    statusMsg.classList.add("error");
    statusMsg.textContent = `Fehler beim Renderlauf: ${err.message || err}`;
  } finally {
    runBtn.disabled = false;
  }
}

runBtn.addEventListener("click", runTest);

testGemmBtn.addEventListener("click", async () => {
  apiResult.hidden = false;
  apiResult.textContent = "Führe GEMM-Matrixmultiplikation aus …";
  const res = await fetch("/api/v1/compute/gemm", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      a: [[1, 2, 3], [4, 5, 6]],
      b: [[7, 8], [9, 10], [11, 12]],
    }),
  });
  const json = await res.json();
  apiResult.textContent = JSON.stringify(json, null, 2);
});

testRenderBtn.addEventListener("click", async () => {
  apiResult.hidden = false;
  apiResult.textContent = "Rendere Dreieck via /api/v1/graphics/render …";
  const res = await fetch("/api/v1/graphics/render", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      width: 128,
      height: 128,
      vertices: [
        { pos: [-1, -1, 0], norm: [0, 0, 1], color: [1, 0.3, 0.2] },
        { pos: [1, -1, 0], norm: [0, 0, 1], color: [0.2, 1, 0.4] },
        { pos: [0, 1, 0], norm: [0, 0, 1], color: [0.3, 0.6, 1] },
      ],
      indices: [[0, 1, 2]],
    }),
  });
  const json = await res.json();
  if (json.success && json.data?.image_b64) {
    renderImg.src = `data:image/bmp;base64,${json.data.image_b64}`;
    renderImg.hidden = false;
    imagePlaceholder.hidden = true;
    imageMeta.textContent = "128×128 px · /api/v1/graphics/render";
    apiResult.textContent = JSON.stringify({
      success: true,
      width: json.data.width,
      height: json.data.height,
      format: json.data.format,
      image_b64_length: json.data.image_b64.length,
    }, null, 2);
  } else {
    apiResult.textContent = JSON.stringify(json, null, 2);
  }
});

init();
