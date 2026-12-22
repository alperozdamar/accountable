import {
  chooseTheme,
  expect,
  openUserMenu,
  SESSION_KEY,
  signOutItem,
  startSignedIn,
  test,
  testSession,
  themeRadio,
  userMenuButton,
} from "./fixtures";
import type { Page } from "@playwright/test";

test.beforeEach(startSignedIn);

const DARK_PAGE = "rgb(4, 35, 46)";
const LIGHT_PAGE = "rgb(240, 244, 245)";

const themeAttribute = (page: Page) => page.evaluate(() => document.documentElement.dataset.theme ?? "");
const bodyBackground = (page: Page) => page.evaluate(() => getComputedStyle(document.body).backgroundColor);

test("the button shows the initials, and the menu the email and the three themes", async ({ page }) => {
  await page.goto("/");
  await expect(userMenuButton(page)).toContainText("AN");
  await userMenuButton(page).click();
  await expect(page.getByText("ann@example.com")).toBeVisible();
  for (const name of ["Light", "Dark", "System"] as const) await expect(themeRadio(page, name)).toBeVisible();
  await expect(themeRadio(page, "Light")).toBeChecked();
  await expect(signOutItem(page)).toBeVisible();
});

test("the menu opens from the keyboard and Escape returns focus to the button", async ({ page }) => {
  await page.goto("/");
  await userMenuButton(page).focus();
  await page.keyboard.press("Enter");
  await expect(themeRadio(page, "Light")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(themeRadio(page, "Light")).toBeHidden();
  await expect(userMenuButton(page)).toBeFocused();
});

test("the sidebar has no theme toggle", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("navigation", { name: "Sections" })).toBeVisible();
  await expect(page.getByRole("button", { name: /^(Dark|Light) mode$/ })).toHaveCount(0);
});

test("Dark applies at once and survives a reload", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  expect(await themeAttribute(page)).toBe("dark");
  expect(await bodyBackground(page)).toBe(DARK_PAGE);

  await page.reload();
  expect(await themeAttribute(page)).toBe("dark");
  await openUserMenu(page);
  await expect(themeRadio(page, "Dark")).toBeChecked();
});

test("the theme survives signing out and back in, and the sign-in screen follows it", async ({ page }) => {
  await page.goto("/");
  await chooseTheme(page, "Dark");
  await userMenuButton(page).click();
  await signOutItem(page).click();
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
  expect(await themeAttribute(page)).toBe("dark");
  expect(await bodyBackground(page)).toBe(DARK_PAGE);

  // Signing back in the test-only way: put a session back and reload.
  await page.evaluate(([key, value]) => localStorage.setItem(key, value), [SESSION_KEY, testSession()]);
  await page.reload();
  await expect(userMenuButton(page)).toBeVisible();
  expect(await themeAttribute(page)).toBe("dark");
});

test("System follows the device's colour scheme, including a change while the page is open", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await chooseTheme(page, "System");
  expect(await themeAttribute(page)).toBe("dark");

  await page.emulateMedia({ colorScheme: "light" });
  await expect.poll(() => themeAttribute(page)).not.toBe("dark");
  expect(await bodyBackground(page)).toBe(LIGHT_PAGE);

  await page.emulateMedia({ colorScheme: "dark" });
  await expect.poll(() => themeAttribute(page)).toBe("dark");

  await page.reload();
  expect(await themeAttribute(page)).toBe("dark");
  await openUserMenu(page);
  await expect(themeRadio(page, "System")).toBeChecked();
});
