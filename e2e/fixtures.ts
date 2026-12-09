// A `page` that fails the test on any console error or warning, or uncaught page error, and a
// `reseed` helper that puts the e2e database back to the sample data.
import { expect, test as base, type Locator, type Page } from "@playwright/test";

export const API = "http://127.0.0.1:8001/api";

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

export async function reseed() {
  const res = await fetch(`${API}/test/reset`, { method: "POST" });
  if (!res.ok) throw new Error(`Reset failed: ${res.status}`);
}

export async function apiGet<T>(path: string): Promise<T> {
  const res = await fetch(`${API}${path}`);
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
