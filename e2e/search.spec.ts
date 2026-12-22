import { expect, startSignedIn, test } from "./fixtures";
import type { Page } from "@playwright/test";

test.beforeEach(startSignedIn);

const box = (page: Page) => page.getByRole("combobox", { name: "Search organizations, contacts and deals" });
const results = (page: Page) => page.getByRole("listbox", { name: "Search results" });

test("an organization is found by part of its name, in any case, and opened with the mouse", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("northw");
  await expect(results(page).getByRole("group", { name: "Organizations" })).toBeVisible();
  await expect(results(page).getByRole("option", { name: /Northwind Logistics/ })).toBeVisible();

  await box(page).fill("NORTHWIND");
  await results(page)
    .getByRole("option", { name: /Northwind Logistics/ })
    .click();
  await expect(page).toHaveURL(/\/organizations\/\d+$/);
  await expect(page.getByRole("heading", { name: "Northwind Logistics", level: 1 })).toBeVisible();
  await expect(results(page)).toBeHidden();
  await expect(box(page)).toHaveValue("");
});

test("a contact is found by first and last name together, and opened from the keyboard", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("MAYA ok");
  const option = results(page).getByRole("option", { name: /Maya Okafor/ });
  await expect(results(page).getByRole("group", { name: "Contacts" })).toBeVisible();
  await expect(option).toBeVisible();

  await page.keyboard.press("ArrowDown");
  await expect(option).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/contacts\/\d+$/);
  await expect(page.getByRole("heading", { name: "Maya Okafor", level: 1 })).toBeVisible();
  await expect(results(page)).toBeHidden();
});

test("a deal is found by part of its name and shows its stage", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("SEAT analytics");
  await expect(results(page).getByRole("group", { name: "Deals" })).toBeVisible();
  const option = results(page).getByRole("option", { name: /200-seat Analytics renewal/ });
  await expect(option).toContainText("Proposal");
  await option.click();
  await expect(page).toHaveURL(/\/deals\/11$/);
  await expect(page.getByRole("heading", { name: "200-seat Analytics renewal", level: 1 })).toBeVisible();
});

test("a result list is at most five long in each group", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("an");
  await expect(results(page)).toBeVisible();
  for (const group of ["Organizations", "Contacts", "Deals"]) {
    const section = results(page).getByRole("group", { name: group });
    if (await section.count()) expect(await section.getByRole("option").count()).toBeLessThanOrEqual(5);
  }
});

test("nothing shows under two characters, and nonsense says so", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("n");
  await expect(results(page)).toBeHidden();

  await box(page).fill("zzzqqq");
  await expect(results(page)).toContainText("No results for “zzzqqq”");
});

test("Escape closes the list and keeps the text", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("northw");
  await expect(results(page)).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(results(page)).toBeHidden();
  await expect(box(page)).toHaveValue("northw");
});

test("/ focuses the box, but not while another field has focus", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.keyboard.press("/");
  await expect(box(page)).toBeFocused();

  await page.goto("/organizations");
  const tableSearch = page.getByRole("searchbox", { name: "Search organizations" });
  await tableSearch.focus();
  await page.keyboard.press("/");
  await expect(tableSearch).toHaveValue("/");
  await expect(box(page)).not.toBeFocused();
});

test("changing the text while a list is open never shows or opens the earlier matches", async ({ page }) => {
  await page.goto("/");
  await box(page).fill("northw");
  const northwind = results(page).getByRole("option", { name: /Northwind Logistics/ });
  await expect(northwind).toBeVisible();

  await box(page).fill("maya ok");
  await expect(northwind).toBeHidden();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL("/");
  await expect(results(page).getByRole("option", { name: /Maya Okafor/ })).toBeVisible();
});
