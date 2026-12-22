/// <reference types="vitest/config" />
import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";

// The only settings the browser gets, read from the root .env or the environment (R84).
function supabaseSettings() {
  const env = { ...loadEnv("development", "..", ""), ...process.env };
  const url = env.SUPABASE_URL;
  const key = env.SUPABASE_PUBLISHABLE_KEY;
  if (process.env.VITEST) return { url: url || "http://supabase.test", key: key || "test-publishable-key" };
  const missing = [!url && "SUPABASE_URL", !key && "SUPABASE_PUBLISHABLE_KEY"].filter(Boolean);
  if (missing.length > 0) throw new Error(`Set ${missing.join(" and ")} in .env or the environment.`);
  return { url, key };
}

const supabase = supabaseSettings();
const apiPort = process.env.API_PORT ?? "8000";
const port = Number(process.env.WEB_PORT ?? "5173");

export default defineConfig({
  plugins: [react()],
  define: {
    __SUPABASE_URL__: JSON.stringify(supabase.url),
    __SUPABASE_PUBLISHABLE_KEY__: JSON.stringify(supabase.key),
  },
  server: {
    host: "127.0.0.1",
    port,
    strictPort: true,
    proxy: {
      "/api": `http://127.0.0.1:${apiPort}`,
    },
  },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: { include: [/\.css\?raw$/] }, // CSS stays off, except where a test reads a stylesheet as text
    coverage: {
      provider: "v8",
      include: ["src/**/*.{ts,tsx}"],
      // main.tsx only mounts the app; the end-to-end tests cover it.
      exclude: ["src/main.tsx", "src/test/**", "src/**/*.test.{ts,tsx}"],
      reporter: ["text-summary", "text"],
      thresholds: { lines: 80, statements: 80, functions: 80, branches: 80 },
    },
  },
});
