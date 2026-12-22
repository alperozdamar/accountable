import { chooseTheme, drag, expect, openUserMenu, startSignedIn, test, themeRadio, userMenuButton } from "./fixtures";
import type { Page } from "@playwright/test";

test.beforeEach(startSignedIn);

const STORAGE_KEY = "accountable-theme";
const DARK_PAGE = "rgb(4, 35, 46)";
const BLACK = "rgb(0, 0, 0)";

const themeAttribute = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme ?? "");
const background = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);

test("starts in light mode, with Light marked in the menu", async ({ page }) => {
  await page.goto("/");
  expect(await themeAttribute(page)).not.toBe("dark");
  await openUserMenu(page);
  await expect(themeRadio(page, "Light")).toBeChecked();
  expect(await background(page, "body")).toBe("rgb(240, 244, 245)");
});

test("choosing Dark switches the whole page at once, without a reload", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  expect(await themeAttribute(page)).toBe("dark");
  expect(await background(page, "body")).toBe(DARK_PAGE);
  expect(await background(page, ".panel")).toBe(BLACK);
});

test("the menu is on every page, and the mode carries across them", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  const nav = page.getByRole("navigation", { name: "Sections" });
  for (const section of ["Organizations", "Contacts", "Deals", "Pipeline", "Dashboard"]) {
    await nav.getByRole("link", { name: section, exact: true }).click();
    await expect(page.getByRole("heading", { level: 1, name: section })).toBeVisible();
    await expect(userMenuButton(page)).toBeVisible();
    expect(await themeAttribute(page)).toBe("dark");
  }
  await page.goto("/deals/1");
  await expect(userMenuButton(page)).toBeVisible();
  expect(await background(page, "body")).toBe(DARK_PAGE);
});

test("dark mode is remembered after a reload, and is set before the app renders", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  await page.reload();
  await expect(userMenuButton(page)).toBeVisible();
  expect(await background(page, "body")).toBe(DARK_PAGE);

  // The inline script in index.html must set it before the app has drawn anything.
  await page.addInitScript(() => {
    const seen = window as unknown as { rootChildrenWhenSet?: number };
    new MutationObserver((_records, observer) => {
      if (document.documentElement.dataset.theme !== "dark") return;
      seen.rootChildrenWhenSet = document.getElementById("root")?.childElementCount ?? 0;
      observer.disconnect();
    }).observe(document, { attributes: true, subtree: true, attributeFilter: ["data-theme"] });
  });
  await page.reload();
  await expect(userMenuButton(page)).toBeVisible();
  expect(await page.evaluate(() => (window as unknown as { rootChildrenWhenSet?: number }).rootChildrenWhenSet)).toBe(
    0,
  );
});

test("switching back to light is remembered too", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  await chooseTheme(page, "Light");
  await page.reload();
  await openUserMenu(page);
  await expect(themeRadio(page, "Light")).toBeChecked();
  expect(await background(page, "body")).toBe("rgb(240, 244, 245)");
});

test("the theme can be chosen from the keyboard", async ({ page }) => {
  await page.goto("/");
  await userMenuButton(page).focus();
  await page.keyboard.press("Enter");
  await themeRadio(page, "Dark").focus();
  await page.keyboard.press("Space");
  expect(await themeAttribute(page)).toBe("dark");
  await themeRadio(page, "Light").focus();
  await page.keyboard.press("Space");
  expect(await themeAttribute(page)).toBe("light");
});

test("a stored value that isn't a mode gives light", async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, "midnight"), STORAGE_KEY);
  await page.goto("/");
  await openUserMenu(page);
  await expect(themeRadio(page, "Light")).toBeChecked();
  expect(await background(page, "body")).toBe("rgb(240, 244, 245)");
});

test("dialogs, the side panel and the board follow dark mode", async ({ page }) => {
  await page.addInitScript((key) => localStorage.setItem(key, "dark"), STORAGE_KEY);
  await page.goto("/organizations");

  await page.getByRole("button", { name: "Add organization" }).click();
  const panel = page.getByRole("dialog", { name: "Add organization" });
  await expect(panel).toBeVisible();
  expect(await panel.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(BLACK);
  await page.keyboard.press("Escape");
  await expect(panel).toBeHidden();

  await page
    .getByRole("button", { name: /^Delete/ })
    .first()
    .click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toBeVisible();
  expect(await dialog.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe(BLACK);
  await dialog.getByRole("button", { name: "OK" }).click();

  await page.goto("/pipeline");
  await drag(page, page.getByTestId("card-1"), page.locator('[data-stage="qualified"] .cards'), "bottom");
  await expect(page.locator('[data-stage="qualified"]').getByTestId("card-1")).toBeVisible();
  expect(await background(page, '[data-testid="card-1"]')).toBe(BLACK);
});
