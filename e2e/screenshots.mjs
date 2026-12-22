// Saves the dashboard and the pipeline in both modes to docs/changes/dark-mode/.
// Not a test. Start the app first with the test-only sign-in (ACCOUNTABLE_TEST_AUTH=1 on the API,
// dummy SUPABASE_URL=http://e2e-project.invalid and SUPABASE_PUBLISHABLE_KEY on the web build, as
// e2e/playwright.config.ts does), then: node e2e/screenshots.mjs [address]
import { chromium } from "@playwright/test";
import path from "node:path";
import { fileURLToPath } from "node:url";

const address = process.argv[2] ?? "http://127.0.0.1:5173";
const outDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "docs", "changes", "dark-mode");
const pages = [
  { name: "dashboard", path: "/", ready: "Sales funnel" },
  { name: "pipeline", path: "/pipeline", ready: "Open pipeline" },
];

// The test-only sign-in (R83): a stored session whose token is `test:<email>`.
const expiresAt = Math.floor(Date.now() / 1000) + 10 * 365 * 24 * 3600;
const email = "ann@example.com";
const session = JSON.stringify({
  access_token: `test:${email}`,
  refresh_token: "e2e-refresh-token",
  token_type: "bearer",
  expires_in: expiresAt - Math.floor(Date.now() / 1000),
  expires_at: expiresAt,
  user: { id: `e2e-${email}`, aud: "authenticated", role: "authenticated", email, app_metadata: {}, user_metadata: {} },
});

const browser = await chromium.launch({ channel: "chrome" });
for (const theme of ["light", "dark"]) {
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  await context.addInitScript(([key, value]) => localStorage.setItem(key, value), ["accountable-theme", theme]);
  await context.addInitScript(
    ([key, value]) => localStorage.setItem(key, value),
    ["sb-e2e-project-auth-token", session],
  );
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
