import { defineConfig } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

// The e2e run has its own database and ports, so it never touches
// data/accountable.db or a running `npm run dev`.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const API_PORT = 8001;
const WEB_PORT = 5174;

export default defineConfig({
  testDir: ".",
  testMatch: "*.spec.ts",
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  expect: { timeout: 7_000 },
  // The HTML report is what CI uploads when a run fails.
  reporter: [["list"], ["html", { open: "never", outputFolder: path.join(root, "playwright-report") }]],
  outputDir: path.join(root, "test-results"),
  globalSetup: "./global-setup.ts",
  use: {
    baseURL: `http://127.0.0.1:${WEB_PORT}`,
    channel: "chrome",
    viewport: { width: 1440, height: 900 },
    trace: "retain-on-failure",
  },
  webServer: [
    {
      command: `uv run uvicorn backend.main:app --host 127.0.0.1 --port ${API_PORT}`,
      cwd: root,
      url: `http://127.0.0.1:${API_PORT}/api/health`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        ACCOUNTABLE_DB: path.join(root, "data", "e2e.db"),
        ACCOUNTABLE_TEST_RESET: "1",
      },
    },
    {
      // --bypass-lock lets this run beside `npm run dev`; it has its own port.
      command: `npm run dev -w frontend -- --bypass-lock`,
      cwd: root,
      url: `http://127.0.0.1:${WEB_PORT}`,
      reuseExistingServer: false,
      timeout: 60_000,
      env: {
        API_PORT: String(API_PORT),
        WEB_PORT: String(WEB_PORT),
      },
    },
  ],
});
