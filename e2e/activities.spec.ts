import { expect, isoDay, startSignedIn, test } from "./fixtures";

test.beforeEach(startSignedIn);

test("log a call with a follow-up on a contact, then edit and delete it", async ({ page }) => {
  await page.goto("/contacts/2");
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const panel = page.getByRole("dialog", { name: "Log activity" });
  await expect(panel).toContainText("For Daniel Brooks");
  await expect(panel.getByLabel("Call")).toBeChecked();
  await panel.getByRole("button", { name: "Log activity" }).click();
  await expect(panel.getByText("Describe what happened")).toBeVisible();
  await panel.getByLabel("Description").fill("Called Daniel about the warehouse rollout");
  await panel.getByLabel("Follow-up date (optional)").fill(isoDay(5));
  await panel.getByRole("button", { name: "Log activity" }).click();
  await expect(panel).toBeHidden();

  const timeline = page.getByRole("list", { name: "Timeline" });
  const first = timeline.locator("li").first();
  await expect(first).toContainText("Called Daniel about the warehouse rollout");
  await expect(first).toContainText("Today,");
  await expect(first).toContainText("Due");

  await first.getByRole("button", { name: /Edit activity/ }).click();
  const edit = page.getByRole("dialog", { name: "Edit activity" });
  await edit.locator(".type-choice label", { hasText: "Email" }).click();
  await edit.getByLabel("Description").fill("Emailed Daniel the rollout plan");
  await edit.getByLabel("Follow-up done").check();
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(timeline.locator("li").first()).toContainText("Emailed Daniel the rollout plan");
  await expect(timeline.locator("li").first()).toContainText("Done");

  await timeline
    .locator("li")
    .first()
    .getByRole("button", { name: /Delete activity/ })
    .click();
  const confirm = page.getByRole("alertdialog", { name: "Delete activity?" });
  await confirm.getByRole("button", { name: "Delete activity" }).click();
  await expect(confirm).toBeHidden();
  await page.reload();
  await expect(timeline).not.toContainText("Emailed Daniel the rollout plan");
});

test("an activity logged on a deal shows in its timeline and its main contact's, newest first", async ({ page }) => {
  await page.goto("/deals/11");
  await page.getByRole("button", { name: "Log activity" }).first().click();
  const panel = page.getByRole("dialog", { name: "Log activity" });
  await panel.locator(".type-choice label", { hasText: "Email" }).click();
  await panel.getByLabel("Description").fill("Sent the renewal quote with the forecasting add-on");
  await panel.getByLabel("Follow-up date (optional)").fill(isoDay(2));
  await panel.getByRole("button", { name: "Log activity" }).click();
  await expect(panel).toBeHidden();

  const timeline = page.getByRole("list", { name: "Timeline" });
  await expect(timeline.locator("li").first()).toContainText("Sent the renewal quote with the forecasting add-on");
  await expect(timeline.locator("li").first()).toContainText("Maya Okafor");

  await page.locator(".details").getByRole("link", { name: "Maya Okafor" }).click();
  await expect(page.getByRole("heading", { name: "Maya Okafor", level: 1 })).toBeVisible();
  await expect(timeline.locator("li").first()).toContainText("Sent the renewal quote with the forecasting add-on");
  await expect(timeline.locator("li").first()).toContainText("200-seat Analytics renewal");

  const times = await timeline.locator(".when").allTextContents();
  expect(times[0]).toMatch(/^Today/);
});

test("a stage change appears in the deal's timeline and can't be edited", async ({ page }) => {
  await page.goto("/deals/11");
  await page.getByRole("button", { name: "Edit deal" }).click();
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByLabel("Stage").selectOption("negotiation");
  await expect(edit.getByLabel("Probability of close (%)")).toHaveValue("75");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();

  const first = page.getByRole("list", { name: "Timeline" }).locator("li").first();
  await expect(first).toContainText("Moved from Proposal to Negotiation");
  await expect(first.getByRole("button")).toHaveCount(0);
  await expect(page.locator(".details")).toContainText("75%");
});
