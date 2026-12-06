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
const downloadReportBtn = document.getElementById("download-report-btn");
const gpuSummary = document.getElementById("gpu-summary");
const testGemmBtn = document.getElementById("test-gemm-btn");
const testRenderBtn = document.getElementById("test-render-btn");
const apiResult = document.getElementById("api-result");
const learningSummary = document.getElementById("learning-summary");
const learningJson = document.getElementById("learning-json");
const refreshLearningBtn = document.getElementById("refresh-learning-btn");
const tabLab = document.getElementById("tab-lab");
const tabHistory = document.getElementById("tab-history");
const panelLab = document.getElementById("panel-lab");
const panelHistory = document.getElementById("panel-history");
const historyCount = document.getElementById("history-count");
const historyEmpty = document.getElementById("history-empty");
const historyList = document.getElementById("history-list");
const clearHistoryBtn = document.getElementById("clear-history-btn");

const HISTORY_STORAGE_KEY = "are.cpuTestlab.renderHistory.v1";
const MAX_HISTORY_ENTRIES = 10;

let presets = [];
let renderHistory = loadHistory();

function loadHistory() {
  try {
    const raw = localStorage.getItem(HISTORY_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((item) => item && typeof item === "object" && typeof item.timestamp === "string" && typeof item.sha256 === "string")
      .slice(0, MAX_HISTORY_ENTRIES);
  } catch {
    return [];
  }
}

function saveHistory() {
  try {
    localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(renderHistory.slice(0, MAX_HISTORY_ENTRIES)));
  } catch {
    // Ignore storage quota or private browsing write errors cleanly.
  }
}

function formatTimestamp(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return date.toLocaleString("de-DE", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function renderHistoryView() {
  historyCount.textContent = String(renderHistory.length);
  clearHistoryBtn.disabled = renderHistory.length === 0;
  historyList.replaceChildren();
  if (renderHistory.length === 0) {
    historyEmpty.hidden = false;
    historyList.hidden = true;
    return;
  }
  historyEmpty.hidden = true;
  historyList.hidden = false;
  for (const entry of renderHistory) {
    const item = document.createElement("article");
    item.className = "history-item";

    const top = document.createElement("div");
    top.className = "history-item-top";

    const title = document.createElement("strong");
    title.textContent = `${entry.backend} · ${entry.pixels}×${entry.pixels} px · Seed ${entry.seed} · ${entry.medianWallMs} ms Median`;

    const timeEl = document.createElement("span");
    timeEl.className = "history-time";
    timeEl.title = entry.timestamp;
    timeEl.textContent = formatTimestamp(entry.timestamp);

    top.append(title, timeEl);

    const hashRow = document.createElement("div");
    hashRow.className = "history-hash-row";

    const replayLine = document.createElement("div");
    replayLine.append("Replay SHA-256: ");
    const replayCode = document.createElement("code");
    replayCode.textContent = entry.sha256;
    replayLine.appendChild(replayCode);
    hashRow.appendChild(replayLine);

    if (entry.receiptSha256) {
      const receiptLine = document.createElement("div");
      receiptLine.append("Receipt SHA-256: ");
      const receiptCode = document.createElement("code");
      receiptCode.textContent = entry.receiptSha256;
      receiptLine.appendChild(receiptCode);
      hashRow.appendChild(receiptLine);
    }

    item.append(top, hashRow);
    historyList.appendChild(item);
  }
}

function recordHistoryRun(receipt, backend) {
  const outcome = receipt?.outcome || {};
  const sha256 = String(outcome.replay_hash_sha256 || receipt?.receipt_sha256 || "");
  if (!sha256) return;
  const entry = {
    timestamp: new Date().toISOString(),
    backend: String(backend || outcome.native_raster?.backend || "tiles"),
    pixels: Number(outcome.pixels || 0),
    seed: Number(outcome.fixture?.seed ?? 0),
    medianWallMs: Number(outcome.median_wall_ms ?? 0),
    sha256,
    receiptSha256: typeof receipt?.receipt_sha256 === "string" ? receipt.receipt_sha256 : null,
  };
  renderHistory = [entry, ...renderHistory].slice(0, MAX_HISTORY_ENTRIES);
  saveHistory();
  renderHistoryView();
}

function selectTab(name) {
  const showHistory = name === "history";
  tabLab.classList.toggle("active", !showHistory);
  tabLab.setAttribute("aria-selected", String(!showHistory));
  panelLab.hidden = showHistory;

  tabHistory.classList.toggle("active", showHistory);
  tabHistory.setAttribute("aria-selected", String(showHistory));
  panelHistory.hidden = !showHistory;
}

async function refreshLearning() {
  try {
    const res = await fetch("/api/v1/learning/status");
    const data = await res.json();
    if (!data.enabled) {
      learningSummary.textContent = "Lernpfad deaktiviert (ARE_LEARNING_DB=off).";
      learningJson.textContent = JSON.stringify(data, null, 2);
      return;
    }
    const profiles = data.profiles || [];
    const totalRuns = profiles.reduce((acc, p) => acc + (p.runs || 0), 0);
    const totalPairs = profiles.reduce((acc, p) => acc + (p.pairs || 0), 0);
    learningSummary.textContent =
      `Aktiv (${data.apply_only ? "apply-only" : "lernen"}): ${profiles.length} Scopes · ` +
      `${totalRuns} Läufe · ${totalPairs} verifizierte A/B-Paare · DB: ${data.database}`;
    learningJson.textContent = JSON.stringify(profiles, null, 2);
  } catch (err) {
    learningSummary.textContent = "Lernpfad-Status konnte nicht geladen werden.";
  }
}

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
    await refreshLearning();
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

    const rl = outcome.raster_learning;
    const el = outcome.export_learning;
    const learnNote = rl
      ? ` Lernpfad: ${rl.outcome} (${rl.served}, ${rl.model?.runs ?? 0} Läufe, ${rl.model?.pairs ?? 0} Paare; Export: ${el?.outcome ?? "—"}).`
      : "";

    statusMsg.innerHTML =
      `<strong>Bestanden:</strong> Der echte CPU-Renderer (${backendSelect.value}) hat das Bild erzeugt. ` +
      `Drei Wiederholungen waren byteidentisch; ${outcome.covered_pixels} Pixel wurden belegt.${learnNote} ` +
      `Details findest du unter »Technische Prüfdaten«.`;

    recordHistoryRun(data.receipt, backendSelect.value);
    await refreshLearning();
  } catch (err) {
    statusMsg.classList.add("error");
    statusMsg.textContent = `Fehler beim Renderlauf: ${err.message || err}`;
  } finally {
    runBtn.disabled = false;
  }
}

runBtn.addEventListener("click", runTest);
refreshLearningBtn.addEventListener("click", refreshLearning);
tabLab.addEventListener("click", () => selectTab("lab"));
tabHistory.addEventListener("click", () => selectTab("history"));
clearHistoryBtn.addEventListener("click", () => {
  renderHistory = [];
  saveHistory();
  renderHistoryView();
});
downloadReportBtn.addEventListener("click", () => {
  const rawText = (receiptJson.textContent || "{}").trim();
  let parsed;
  try {
    parsed = JSON.parse(rawText);
  } catch {
    parsed = { raw: rawText };
  }
  const outcome = parsed && typeof parsed === "object" ? parsed.outcome : null;
  const seed = outcome?.fixture?.seed;
  const digestPrefix = typeof parsed?.receipt_sha256 === "string" ? `-${parsed.receipt_sha256.slice(0, 8)}` : "";
  const filename = outcome && outcome.pixels
    ? `are-cpu-report-${outcome.pixels}px-seed${seed ?? "0"}${digestPrefix}.json`
    : "are-cpu-report.json";
  const blob = new Blob([JSON.stringify(parsed, null, 2) + "\n"], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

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

renderHistoryView();
init();
