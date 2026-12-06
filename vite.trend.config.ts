import path from "node:path";
import { fileURLToPath } from "node:url";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [react()],
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
  },
  build: {
    outDir: path.resolve(__dirname, "public/vendor"),
    emptyOutDir: false,
    lib: {
      entry: path.resolve(__dirname, "src/ui/PerformanceTrendChart.tsx"),
      formats: ["es"],
      fileName: () => "trend-chart.js",
    },
    sourcemap: false,
  },
});
