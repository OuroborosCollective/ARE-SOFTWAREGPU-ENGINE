export interface TrendRunEntry {
  timestamp: string;
  backend: string;
  pixels: number;
  seed: number;
  medianWallMs: number;
  sha256: string;
}

export interface ChartPoint {
  shortLabel: string;
  label: string;
  runIndex: number;
  medianWallMs: number;
  backend: string;
  pixels: number;
  seed: number;
  timestamp: string;
}

export function buildTrendChartPoints(
  runs: TrendRunEntry[],
  limit = 5
): ChartPoint[] {
  const safeRuns = Array.isArray(runs) ? runs : [];
  const recentChronological = safeRuns.slice(0, Math.max(0, limit)).reverse();
  return recentChronological.map((run, idx) => {
    const ms = Number(run.medianWallMs);
    const backend = String(run.backend || "tiles");
    const pixels = Number(run.pixels) || 0;
    return {
      shortLabel: `#${idx + 1} ${backend}`,
      label: `#${idx + 1} (${backend}, ${pixels}px)`,
      runIndex: idx + 1,
      medianWallMs: Number.isFinite(ms) && ms >= 0 ? ms : 0,
      backend,
      pixels,
      seed: Number(run.seed) || 0,
      timestamp: String(run.timestamp || ""),
    };
  });
}
