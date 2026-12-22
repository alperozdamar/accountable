import { API, expect, reseed, SESSION_KEY, signIn, signOutItem, test, testToken, userMenuButton } from "./fixtures";
import type { Page } from "@playwright/test";

const EMAIL = "ann@example.com";

test.beforeEach(async () => {
  await reseed();
});

const signInButton = (page: Page) => page.getByRole("button", { name: "Sign in", exact: true });
const sections = (page: Page) => page.getByRole("navigation", { name: "Sections" });

test("signed out, every page shows only the sign-in screen", async ({ page }) => {
  for (const path of ["/", "/deals", "/deals/1"]) {
    await page.goto(path);
    await expect(signInButton(page)).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password")).toBeVisible();
    await expect(sections(page)).toHaveCount(0);
    await expect(page.getByRole("table")).toHaveCount(0);
  }
});

test("the API refuses a call without a sign-in, and with a token that is not one", async ({ request }) => {
  const without = await request.get(`${API}/organizations`);
  expect(without.status()).toBe(401);
  expect(await without.json()).toEqual({ detail: "Sign in to continue" });

  const garbage = await request.get(`${API}/organizations`, { headers: { Authorization: "Bearer nonsense" } });
  expect(garbage.status()).toBe(401);

  const health = await request.get(`${API}/health`);
  expect(await health.json()).toEqual({ status: "ok" });

  const signedIn = await request.get(`${API}/organizations`, { headers: { Authorization: `Bearer ${testToken()}` } });
  expect(signedIn.status()).toBe(200);
});

test("signed in, the page that was asked for opens, and a reload stays signed in", async ({ page }) => {
  await signIn(page, EMAIL);
  await page.goto("/deals/1");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(signInButton(page)).toHaveCount(0);
  await expect(sections(page)).toBeVisible();

  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(signInButton(page)).toHaveCount(0);
});

test("signing out shows the sign-in screen, with no data left in the page", async ({ page }) => {
  await signIn(page, EMAIL);
  await page.goto("/organizations");
  await expect(page.getByRole("table", { name: "Organizations" })).toBeVisible();

  await userMenuButton(page).click();
  await signOutItem(page).click();

  await expect(signInButton(page)).toBeVisible();
  await expect(sections(page)).toHaveCount(0);
  await expect(page.getByRole("table")).toHaveCount(0);
  await expect(page.getByText("Arcadia Software")).toHaveCount(0);
  expect(await page.evaluate((key) => localStorage.getItem(key), SESSION_KEY)).toBeNull();

  // Still signed out after a reload.
  await page.reload();
  await expect(signInButton(page)).toBeVisible();
});
