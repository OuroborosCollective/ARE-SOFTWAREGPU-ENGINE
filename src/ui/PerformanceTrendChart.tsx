import { createRoot, type Root } from "react-dom/client";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  buildTrendChartPoints,
  type ChartPoint,
  type TrendRunEntry,
} from "./trendData.js";

export type { TrendRunEntry };

const roots = new WeakMap<HTMLElement, Root>();

function formatShortTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString("de-DE", {
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

function CustomTooltip({
  active,
  payload,
}: {
  active?: boolean;
  payload?: Array<{ payload: ChartPoint }>;
}) {
  if (!active || !payload || payload.length === 0) return null;
  const pt = payload[0].payload;
  return (
    <div
      style={{
        background: "#ffffff",
        border: "1px solid #cbd5e1",
        borderRadius: "8px",
        padding: "8px 10px",
        fontSize: "12px",
        color: "#0f172a",
        boxShadow: "0 4px 12px rgba(15, 23, 42, 0.08)",
      }}
    >
      <div style={{ fontWeight: 700, marginBottom: "4px" }}>
        {pt.label} · {pt.medianWallMs.toFixed(3)} ms
      </div>
      <div style={{ color: "#475569" }}>
        Backend: <code>{pt.backend}</code> · {pt.pixels}×{pt.pixels} px
      </div>
      <div style={{ color: "#475569" }}>
        Seed: {pt.seed} · {formatShortTime(pt.timestamp)}
      </div>
    </div>
  );
}

function PerformanceTrendChart({ runs }: { runs: TrendRunEntry[] }) {
  const data = buildTrendChartPoints(runs, 5);

  if (data.length === 0) {
    return (
      <div className="trend-empty">
        Noch keine Testläufe vorhanden. Starte mindestens einen Testlauf, um den
        Median-Wall-MS-Trend der letzten 5 Läufe anzuzeigen.
      </div>
    );
  }

  return (
    <div style={{ width: "100%", minWidth: 0, height: 220 }}>
      <ResponsiveContainer width="100%" height={220} minWidth={0}>
        <LineChart data={data} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
          <XAxis
            dataKey="shortLabel"
            interval="preserveStartEnd"
            padding={{ left: 10, right: 10 }}
            tick={{ fontSize: 11, fill: "#475569" }}
            stroke="#cbd5e1"
          />
          <YAxis
            tick={{ fontSize: 11, fill: "#475569" }}
            stroke="#cbd5e1"
            unit=" ms"
            width={56}
          />
          <Tooltip content={<CustomTooltip />} />
          <Line
            type="monotone"
            dataKey="medianWallMs"
            name="Median Wall MS"
            stroke="#0891b2"
            strokeWidth={2.5}
            dot={{ r: 4, fill: "#0891b2", stroke: "#ffffff", strokeWidth: 1.5 }}
            activeDot={{ r: 6, fill: "#0e7490" }}
            isAnimationActive={false}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

export function renderPerformanceTrendChart(
  container: HTMLElement | null,
  runs: TrendRunEntry[]
): void {
  if (!container) return;
  let root = roots.get(container);
  if (!root) {
    root = createRoot(container);
    roots.set(container, root);
  }
  root.render(<PerformanceTrendChart runs={runs} />);
}
