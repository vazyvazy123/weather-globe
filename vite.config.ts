import { defineConfig } from "vitest/config"
import react from "@vitejs/plugin-react"

export default defineConfig({
  plugins: [react()],
  worker: { format: "es" },
  build: {
    target: "es2022",
    chunkSizeWarningLimit: 1500,
    // two pages: the portfolio at / and the Weather Globe app at /globe/
    rollupOptions: { input: { main: "index.html", globe: "globe/index.html" } },
  },
  test: { include: ["test/**/*.test.ts"], environment: "node" },
})
