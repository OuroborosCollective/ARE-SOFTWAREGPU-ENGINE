import { renderPerformanceTrendChart } from "/vendor/trend-chart.js";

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
const learningKpis = document.getElementById("learning-kpis");
const learningTableWrap = document.getElementById("learning-table-wrap");
const learningTableBody = document.getElementById("learning-table-body");
const learningJson = document.getElementById("learning-json");
const refreshLearningBtn = document.getElementById("refresh-learning-btn");
const stabilizeLearningBtn = document.getElementById("stabilize-learning-btn");
const tabLab = document.getElementById("tab-lab");
const tabHistory = document.getElementById("tab-history");
const panelLab = document.getElementById("panel-lab");
const panelHistory = document.getElementById("panel-history");
const historyCount = document.getElementById("history-count");
const historyEmpty = document.getElementById("history-empty");
const historyList = document.getElementById("history-list");
const clearHistoryBtn = document.getElementById("clear-history-btn");
const trendChartContainer = document.getElementById("trend-chart");
const trendSummary = document.getElementById("trend-summary");
const androidPlatformNotice = document.getElementById("android-platform-notice");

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

function renderTrendView() {
  const count = Math.min(5, renderHistory.length);
  if (trendSummary) {
    trendSummary.textContent = `${count} / 5 Läufe`;
  }
  if (!panelLab.hidden) {
    renderPerformanceTrendChart(trendChartContainer, renderHistory);
  }
}

function renderHistoryView() {
  historyCount.textContent = String(renderHistory.length);
  clearHistoryBtn.disabled = renderHistory.length === 0;
  renderTrendView();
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

  if (!showHistory) {
    renderTrendView();
  }
}

function formatPathLabel(profile) {
  const scope = profile.scope || {};
  const metrics = profile.metrics || {};
  const variant = scope.variant ? String(scope.variant) : null;
  if (metrics.active_path === "blocked") {
    return { text: "Blockiert · Referenz-Fallback", cls: "badge-blocked" };
  }
  if (metrics.active_path === "candidate") {
    return {
      text: variant ? `Kandidat aktiv (${variant})` : "Kandidat aktiv",
      cls: "badge-active",
    };
  }
  if (metrics.evidence_state === "verified-reference-kept") {
    return { text: "Referenz aktiv (<10% Gewinn)", cls: "badge-ref" };
  }
  if (metrics.evidence_state === "probing") {
    return { text: "Prüfung (Referenz aktiv)", cls: "badge-probing" };
  }
  return { text: "Referenz · Beobachtung", cls: "badge-observe" };
}

function formatScopeName(profile) {
  const scope = profile.scope || {};
  const stage = String(scope.stage || "raster");
  const backend = scope.backend ? String(scope.backend) : stage;
  const dims = scope.width && scope.height ? `${scope.width}×${scope.height} px` : "";
  const variant = scope.variant ? String(scope.variant) : "referenzkern";
  const implTag =
    profile.is_current === true
      ? "aktuell"
      : typeof scope.implementation === "string"
        ? `Rev. ${scope.implementation.slice(0, 7)}`
        : "";
  const detail = [dims, variant, implTag].filter(Boolean).join(" · ");
  return { primary: stage === "bmp-byte-export" ? "bmp-byte-export" : backend, detail };
}

function renderLearningData(data) {
  if (!data.enabled) {
    learningSummary.textContent = "Lernpfad deaktiviert (ARE_LEARNING_DB=off).";
    if (learningKpis) learningKpis.hidden = true;
    if (learningTableWrap) learningTableWrap.hidden = true;
    learningJson.textContent = JSON.stringify(data, null, 2);
    return;
  }

  const profiles = data.profiles || [];
  const summary = data.summary || {};
  const totalRuns = summary.total_runs ?? profiles.reduce((acc, p) => acc + (p.runs || 0), 0);
  const totalPairs = summary.total_pairs ?? profiles.reduce((acc, p) => acc + (p.pairs || 0), 0);
  const candidateActive = summary.candidate_active_scopes ?? 0;
  const blockedCount = summary.blocked_scopes ?? 0;

  learningSummary.textContent =
    `Aktiv (${data.apply_only ? "apply-only" : "lernen"}): ${profiles.length} Scopes · ` +
    `${totalRuns} Läufe · ${totalPairs} verifizierte A/B-Paare · DB: ${data.database}`;

  if (learningKpis) {
    learningKpis.replaceChildren();
    const topGainText =
      summary.best_improvement_pct !== null && summary.best_improvement_pct !== undefined
        ? `+${Number(summary.best_improvement_pct).toFixed(1)} % (−${Number(summary.best_time_saved_ms ?? 0).toFixed(3)} ms)`
        : "— (≥10 % & 4 Paare nötig)";
    const kpis = [
      { label: "Profile / Läufe", value: `${profiles.length} Scopes · ${totalRuns}` },
      { label: "Aktive Optimierungen", value: `${candidateActive} Kandidat(en) aktiv` },
      { label: "Belegter Top-Gewinn", value: summary.best_scope_label ? `${topGainText} · ${summary.best_scope_label}` : topGainText },
      { label: "Parität / Fallbacks", value: `${totalPairs} Paare · ${blockedCount} blockiert` },
    ];
    for (const kpi of kpis) {
      const box = document.createElement("div");
      box.className = "kpi-box";
      const lbl = document.createElement("span");
      lbl.className = "kpi-label";
      lbl.textContent = kpi.label;
      const val = document.createElement("strong");
      val.className = "kpi-value";
      val.textContent = kpi.value;
      box.append(lbl, val);
      learningKpis.appendChild(box);
    }
    learningKpis.hidden = false;
  }

  if (learningTableBody && learningTableWrap) {
    learningTableBody.replaceChildren();
    if (profiles.length === 0) {
      learningTableWrap.hidden = true;
    } else {
      for (const profile of profiles) {
        const scope = profile.scope || {};
        const metrics = profile.metrics || {};
        const tr = document.createElement("tr");

        const tdScope = document.createElement("td");
        const scopeInfo = formatScopeName(profile);
        const strongName = document.createElement("strong");
        strongName.textContent = scopeInfo.primary;
        const subInfo = document.createElement("div");
        subInfo.className = "cell-sub";
        subInfo.textContent = scopeInfo.detail;
        tdScope.append(strongName, subInfo);

        const tdPath = document.createElement("td");
        const badgeInfo = formatPathLabel(profile);
        const badge = document.createElement("span");
        badge.className = `path-badge ${badgeInfo.cls}`;
        badge.textContent = badgeInfo.text;
        tdPath.appendChild(badge);

        const tdTime = document.createElement("td");
        tdTime.className = "mono-cell";
        if (metrics.reference_ms !== null && metrics.reference_ms !== undefined && metrics.candidate_ms !== null && metrics.candidate_ms !== undefined) {
          const delta = Number(metrics.time_saved_ms ?? 0);
          const deltaSign = delta > 0 ? `−${delta.toFixed(3)}` : `+${Math.abs(delta).toFixed(3)}`;
          const line1 = document.createElement("div");
          line1.textContent = `${Number(metrics.reference_ms).toFixed(3)} → ${Number(metrics.candidate_ms).toFixed(3)} ms`;
          const line2 = document.createElement("div");
          line2.className = "cell-sub";
          line2.textContent = `Δ ${deltaSign} ms`;
          tdTime.append(line1, line2);
        } else if (metrics.reference_ms !== null && metrics.reference_ms !== undefined) {
          tdTime.textContent = `${Number(metrics.reference_ms).toFixed(3)} ms (Ref)`;
        } else {
          tdTime.textContent = "—";
        }

        const tdPct = document.createElement("td");
        tdPct.className = "mono-cell";
        if (metrics.improvement_pct !== null && metrics.improvement_pct !== undefined) {
          const pct = Number(metrics.improvement_pct);
          const pctSpan = document.createElement("span");
          pctSpan.className = pct >= 10 && metrics.active_path === "candidate" ? "pct-gain" : pct < 0 ? "pct-loss" : "pct-neutral";
          pctSpan.textContent = `${pct >= 0 ? "+" : ""}${pct.toFixed(1)} %`;
          const factorDiv = document.createElement("div");
          factorDiv.className = "cell-sub";
          factorDiv.textContent = metrics.speedup_factor ? `${Number(metrics.speedup_factor).toFixed(2)}×` : "";
          tdPct.append(pctSpan, factorDiv);
        } else {
          tdPct.textContent = "—";
        }

        const tdEvidence = document.createElement("td");
        const pairs = Number(profile.pairs ?? 0);
        const minPairs = Number(metrics.min_pairs ?? 4);
        const wins = Number(metrics.recent_wins_count ?? 0);
        if (metrics.evidence_state === "observe-only") {
          tdEvidence.textContent = `${profile.runs || 0} Läufe · kein Alternativpfad`;
        } else if (metrics.evidence_state === "blocked-fallback") {
          tdEvidence.textContent = `Blockiert nach Abweichung (${pairs} Paare)`;
        } else {
          tdEvidence.textContent = `${pairs}/${minPairs} Paare · ${wins}/4 Wins`;
        }

        tr.append(tdScope, tdPath, tdTime, tdPct, tdEvidence);
        learningTableBody.appendChild(tr);
      }
      learningTableWrap.hidden = false;
    }
  }

  learningJson.textContent = JSON.stringify(profiles, null, 2);
}

async function refreshLearning() {
  try {
    const res = await fetch("/api/v1/learning/status");
    const data = await res.json();
    renderLearningData(data);
  } catch (err) {
    learningSummary.textContent = "Lernpfad-Status konnte nicht geladen werden.";
  }
}

async function stabilizeLearning() {
  if (!stabilizeLearningBtn) return;
  stabilizeLearningBtn.disabled = true;
  refreshLearningBtn.disabled = true;
  learningSummary.textContent = "Stabilisiere Render-Arten (tiles, tiles-plan, bands, native-cpp) mit A/B-Parität …";
  try {
    const res = await fetch("/api/v1/learning/stabilize", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        seed: Number(seedInput.value) || 686,
        pixels: Number(pixelsSelect.value) || 64,
        rounds: 2,
      }),
    });
    const data = await res.json();
    if (!res.ok || !data.success) {
      throw new Error(data.error || `HTTP ${res.status}`);
    }
    renderLearningData(data);
    statusMsg.classList.remove("error");
    const okCount = Array.isArray(data.results) ? data.results.length : 0;
    const activeOpt = data.summary?.candidate_active_scopes ?? 0;
    statusMsg.innerHTML =
      `<strong>Stabilisiert:</strong> ${okCount} Render-Arten kalibriert (2×3 SHA-256-Läufe je Backend). ` +
      `Aktive Optimierungen: ${activeOpt} von ${data.summary?.total_scopes ?? 0} Scopes.`;
  } catch (err) {
    statusMsg.classList.add("error");
    statusMsg.textContent = `Fehler bei Profil-Stabilisierung: ${err.message || err}`;
  } finally {
    stabilizeLearningBtn.disabled = false;
    refreshLearningBtn.disabled = false;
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
    const rlMetrics = rl?.metrics;
    const gainText =
      rlMetrics?.improvement_pct !== null && rlMetrics?.improvement_pct !== undefined
        ? `, Δ ${Number(rlMetrics.time_saved_ms ?? 0) >= 0 ? "−" : "+"}${Math.abs(Number(rlMetrics.time_saved_ms ?? 0)).toFixed(3)} ms (${Number(rlMetrics.improvement_pct) >= 0 ? "+" : ""}${Number(rlMetrics.improvement_pct).toFixed(1)} %)`
        : "";
    const learnNote = rl
      ? ` Lernpfad: ${rl.outcome} · Pfad ${rl.served}${gainText} (${rl.model?.runs ?? 0} Läufe, ${rl.model?.pairs ?? 0} Paare; Export: ${el?.served ?? "—"}).`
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
if (stabilizeLearningBtn) {
  stabilizeLearningBtn.addEventListener("click", stabilizeLearning);
}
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

if (androidPlatformNotice && /android/i.test(navigator.userAgent || "")) {
  androidPlatformNotice.hidden = false;
}

renderHistoryView();
init();
