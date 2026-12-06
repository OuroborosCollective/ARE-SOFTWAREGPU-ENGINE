import test from "node:test";
import assert from "node:assert/strict";
import { buildTrendChartPoints, type ChartPoint, type TrendRunEntry } from "./trendData.js";

function makeRun(idx: number, medianWallMs: number, backend = "tiles"): TrendRunEntry {
  return {
    timestamp: `2026-12-06T06:00:0${idx}.000Z`,
    backend,
    pixels: 64 * ((idx % 2) + 1),
    seed: 100 + idx,
    medianWallMs,
    sha256: `hash-${idx}`,
  };
}

test("buildTrendChartPoints returns empty array for empty input", () => {
  assert.deepEqual(buildTrendChartPoints([]), []);
});

test("buildTrendChartPoints limits to last 5 runs in chronological order", () => {
  // History is stored newest-first ([run7, run6, run5, run4, run3, run2, run1])
  const newestFirst = [
    makeRun(7, 17.2, "native-cpp"),
    makeRun(6, 13.4, "native-cpp"),
    makeRun(5, 5.8, "bands"),
    makeRun(4, 6.1, "tiles-plan"),
    makeRun(3, 7.5, "tiles"),
    makeRun(2, 9.0, "tiles"),
    makeRun(1, 10.0, "tiles"),
  ];

  const points = buildTrendChartPoints(newestFirst);
  assert.equal(points.length, 5);
  assert.deepEqual(
    points.map((p: ChartPoint) => p.medianWallMs),
    [7.5, 6.1, 5.8, 13.4, 17.2]
  );
  assert.equal(points[0].shortLabel, "#1 tiles");
  assert.equal(points[4].shortLabel, "#5 native-cpp");
  assert.equal(points[4].runIndex, 5);
});

test("buildTrendChartPoints sanitizes invalid numeric values", () => {
  const points = buildTrendChartPoints([
    makeRun(1, Number.NaN, "bands"),
    makeRun(2, -4, "tiles"),
  ]);
  assert.equal(points[0].medianWallMs, 0);
  assert.equal(points[1].medianWallMs, 0);
});
