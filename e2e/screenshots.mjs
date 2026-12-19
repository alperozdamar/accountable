// Saves the dashboard and the pipeline in both modes to docs/changes/dark-mode/.
// Not a test. Start the app first (`npm run dev`), then: node e2e/screenshots.mjs [address]
import { chromium } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const address = process.argv[2] ?? "http://127.0.0.1:5173";
const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "docs", "changes", "dark-mode");
const pages = [
  { name: "dashboard", path: "/", ready: "Sales funnel" },
  { name: "pipeline", path: "/pipeline", ready: "Open pipeline" },
];

const browser = await chromium.launch({ channel: "chrome" });
for (const theme of ["light", "dark"]) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(([key, value]) => localStorage.setItem(key, value), ["accountable-theme", theme]);
  const page = await context.newPage();
  for (const { name, path: route, ready } of pages) {
    await page.goto(address + route);
    await page.getByText(ready).first().waitFor();
    await page.waitForTimeout(500);
    await page.screenshot({ path: path.join(outDir, `${name}-${theme}.png`) });
  }
  await context.close();
}
await browser.close();
