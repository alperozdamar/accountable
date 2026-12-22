import { expect, reseed, signIn, test } from "./fixtures";
import type { Page } from "@playwright/test";

const ANN = "ann@example.com";
const BOB = "bob@example.com";

test.beforeEach(async ({ page }) => {
  await reseed();
  await signIn(page, ANN);
});

async function addOrganization(page: Page, name: string) {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const panel = page.getByRole("dialog", { name: "Add organization" });
  await panel.getByLabel("Name").fill(name);
  await panel.getByRole("button", { name: "Add organization" }).click();
  await expect(panel).toBeHidden();
}

test("a new organization, contact and deal show who added them", async ({ page }) => {
  await addOrganization(page, "Zephyr Robotics");
  await page.getByRole("cell", { name: "Zephyr Robotics", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Zephyr Robotics", level: 1 })).toBeVisible();
  await expect(page.locator(".details")).toContainText("Added by");
  await expect(page.locator(".details")).toContainText(ANN);

  await page.goto("/contacts");
  await page.getByRole("button", { name: "Add contact" }).click();
  const contact = page.getByRole("dialog", { name: "Add contact" });
  await contact.getByLabel("First name").fill("Fiona");
  await contact.getByLabel("Last name").fill("Gale");
  await contact.getByLabel("Organization").selectOption("Bluebird Analytics");
  await contact.getByRole("button", { name: "Add contact" }).click();
  await expect(contact).toBeHidden();
  await page.getByRole("cell", { name: "Fiona Gale", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Fiona Gale", level: 1 })).toBeVisible();
  await expect(page.locator(".details")).toContainText("Added by");
  await expect(page.locator(".details")).toContainText(ANN);

  await page.goto("/deals");
  await page.getByRole("button", { name: "Add deal" }).click();
  const deal = page.getByRole("dialog", { name: "Add deal" });
  await deal.getByLabel("Name").fill("Premium support plan");
  await deal.getByLabel("Value in US dollars").fill("15000");
  await deal.getByLabel("Expected close date").fill("2030-01-15");
  await deal.getByRole("button", { name: "Add deal" }).click();
  await expect(deal).toBeHidden();
  await page.getByRole("cell", { name: "Premium support plan", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Premium support plan", level: 1 })).toBeVisible();
  await expect(page.locator(".details")).toContainText("Added by");
  await expect(page.locator(".details")).toContainText(ANN);
});

test("a note, and a stage change, show the user in the timeline", async ({ page }) => {
  await page.goto("/deals/11");
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const panel = page.getByRole("dialog", { name: "Log activity" });
  await panel.getByLabel("Description").fill("Checked the renewal terms");
  await panel.getByRole("button", { name: "Log activity" }).click();
  await expect(panel).toBeHidden();

  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(timeline.locator("li").first()).toContainText("Checked the renewal terms");
  await expect(timeline.locator("li").first()).toContainText(ANN);

  await page.getByRole("button", { name: "Edit deal" }).click();
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByLabel("Stage").selectOption("negotiation");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await expect(timeline.locator("li").first()).toContainText("Moved from Proposal to Negotiation");
  await expect(timeline.locator("li").first()).toContainText(ANN);
});

test("sample records show Sample data", async ({ page }) => {
  for (const path of ["/organizations/1", "/contacts/1", "/deals/1"]) {
    await page.goto(path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator(".details")).toContainText("Sample data");
  }
});

test("a second user sees the first user's records and can change them", async ({ page, browser }) => {
  await addOrganization(page, "Shared Holdings");

  const context = await browser.newContext();
  const other = await context.newPage();
  await signIn(other, BOB);
  await other.goto("/organizations");
  await other.getByRole("cell", { name: "Shared Holdings", exact: true }).click();
  await expect(other.locator(".details")).toContainText(ANN);

  await other.getByRole("button", { name: "Edit organization" }).click();
  const edit = other.getByRole("dialog", { name: "Edit organization" });
  await edit.getByLabel("Name").fill("Shared Holdings Ltd");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await other.reload();
  await expect(other.getByRole("heading", { name: "Shared Holdings Ltd", level: 1 })).toBeVisible();
  // The person who added it stays the one who added it.
  await expect(other.locator(".details")).toContainText(ANN);
  await expect(other.locator(".details")).not.toContainText(BOB);
  await context.close();
});
