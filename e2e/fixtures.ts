// A `page` that fails the test on any console error or warning, or uncaught page error, and a
// `reseed` helper that puts the e2e database back to the sample data.
import { expect, test as base, type Locator, type Page } from "@playwright/test";

export const API = "http://127.0.0.1:8001/api";

// The test-only sign-in (R83): the API takes `test:<email>` as a token when it runs with
// ACCOUNTABLE_TEST_AUTH=1 on SQLite. The dummy Supabase address below is given to Vite by
// playwright.config.ts and is never reachable; supabase-js keeps its session under a key made
// from the first part of that address's host, so a stored session is found without any call.
export const TEST_USER = "ann@example.com";
const SUPABASE_REF = "e2e-project";
export const SESSION_KEY = `sb-${SUPABASE_REF}-auth-token`;

export function testToken(email: string = TEST_USER): string {
  return `test:${email}`;
}

const authHeaders = (email: string): Record<string, string> => ({ Authorization: `Bearer ${testToken(email)}` });

/** The session supabase-js keeps in local storage, for a person signed in the test-only way. */
export function testSession(email: string = TEST_USER): string {
  const now = Math.floor(Date.now() / 1000);
  const expiresAt = now + 10 * 365 * 24 * 3600;
  return JSON.stringify({
    access_token: testToken(email),
    refresh_token: "e2e-refresh-token",
    token_type: "bearer",
    expires_in: expiresAt - now,
    expires_at: expiresAt,
    user: {
      id: `e2e-${email}`,
      aud: "authenticated",
      role: "authenticated",
      email,
      app_metadata: {},
      user_metadata: {},
      created_at: "2026-01-01T00:00:00Z",
    },
  });
}

/**
 * Signs the page in as `email` before anything loads, by putting a session in local storage.
 * It is put there once per tab: after "Sign out" a reload stays signed out.
 */
export async function signIn(page: Page, email: string = TEST_USER): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      if (sessionStorage.getItem("e2e-signed-in")) return;
      sessionStorage.setItem("e2e-signed-in", "1");
      localStorage.setItem(key, value);
    },
    [SESSION_KEY, testSession(email)],
  );
}

export const userMenuButton = (page: Page) => page.getByRole("button", { name: "User menu" });
export const themeRadio = (page: Page, name: "Light" | "Dark" | "System") =>
  page.getByRole("menuitemradio", { name, exact: true }).or(page.getByRole("radio", { name, exact: true }));
export const signOutItem = (page: Page) =>
  page.getByRole("menuitem", { name: "Sign out" }).or(page.getByRole("button", { name: "Sign out" }));

/** Opens the user menu if it isn't open. */
export async function openUserMenu(page: Page): Promise<void> {
  if (!(await themeRadio(page, "Light").isVisible())) await userMenuButton(page).click();
  await expect(themeRadio(page, "Light")).toBeVisible();
}

/** Picks a theme in the user menu, then closes the menu. */
export async function chooseTheme(page: Page, name: "Light" | "Dark" | "System"): Promise<void> {
  await openUserMenu(page);
  await themeRadio(page, name).click();
  await page.keyboard.press("Escape");
}

/** For `test.beforeEach`: the sample data, and a signed-in page. */
export async function startSignedIn({ page }: { page: Page }): Promise<void> {
  await reseed();
  await signIn(page);
}

export const test = base.extend<{ consoleProblems: string[] }>({
  consoleProblems: async ({}, use) => {
    await use([]);
  },
  page: async ({ page, consoleProblems }, use) => {
    page.on("console", (msg) => {
      if (msg.type() === "error" || msg.type() === "warning") {
        consoleProblems.push(`${msg.type()}: ${msg.text()}`);
      }
    });
    page.on("pageerror", (err) => consoleProblems.push(`pageerror: ${err.message}`));
    await use(page);
    expect(consoleProblems, "the browser console should stay empty").toEqual([]);
  },
});

export { expect };

export async function reseed(email: string = TEST_USER) {
  const res = await fetch(`${API}/test/reset`, { method: "POST", headers: authHeaders(email) });
  if (!res.ok) throw new Error(`Reset failed: ${res.status}`);
}

export async function apiGet<T>(path: string, email: string = TEST_USER): Promise<T> {
  const res = await fetch(`${API}${path}`, { headers: authHeaders(email) });
  if (!res.ok) throw new Error(`${path}: ${res.status}`);
  return (await res.json()) as T;
}

/** A date as the app sees it, in local time, offset from today. */
export function isoDay(offsetDays = 0): string {
  const d = new Date();
  d.setDate(d.getDate() + offsetDays);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** The text of the first cell in each body row of a table. */
export async function firstColumn(page: Page, table: string): Promise<string[]> {
  return page.getByRole("table", { name: table }).locator("tbody tr td:first-child").allTextContents();
}

/** Drag with stepped mouse moves, which the board's pointer sensor needs. */
export async function drag(page: Page, from: Locator, to: Locator, position: "top" | "bottom" | "center" = "center") {
  await from.scrollIntoViewIfNeeded();
  const a = await from.boundingBox();
  const b = await to.boundingBox();
  if (!a || !b) throw new Error("drag target not visible");
  const startX = a.x + a.width / 2;
  const startY = a.y + Math.min(30, a.height / 2);
  const endX = b.x + b.width / 2;
  const endY = position === "top" ? b.y + 6 : position === "bottom" ? b.y + b.height - 6 : b.y + b.height / 2;
  await page.mouse.move(startX, startY);
  await page.mouse.down();
  await page.mouse.move(startX + 8, startY + 8, { steps: 4 });
  await page.mouse.move(endX, endY, { steps: 25 });
  await page.mouse.move(endX, endY + 1, { steps: 3 });
  await page.mouse.up();
}

/**
 * Move a board card from the keyboard: Space picks it up, arrows move it, Space drops it.
 * Waits for each step to show, as a person would, since the board measures its columns
 * a frame after a card is picked up.
 */
export async function keyboardMove(page: Page, dealId: number, keys: string[], toStage: string) {
  await page.getByTestId(`card-${dealId}`).focus();
  await page.keyboard.press("Space");
  await expect(page.locator(".card.lifted")).toBeVisible();
  for (const key of keys) {
    await page.keyboard.press(key);
    await page.waitForTimeout(80);
  }
  await expect(page.locator(`[data-stage="${toStage}"] [data-testid="card-${dealId}"]`)).toBeVisible();
  await page.keyboard.press("Space");
  await expect(page.locator(".card.lifted")).toHaveCount(0);
}
