import { expect, signIn, startSignedIn, test } from "./fixtures";

test.beforeEach(startSignedIn);

test("a change made in the browser is still there after a reload and in a new browser", async ({ page, browser }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Add organization" }).click();
  const panel = page.getByRole("dialog", { name: "Add organization" });
  await panel.getByLabel("Name").fill("Persisted Partners");
  await panel.getByLabel("Notes (optional)").fill("Added in one browser, read in another.");
  await panel.getByRole("button", { name: "Add organization" }).click();
  await expect(panel).toBeHidden();

  await page.reload();
  await expect(page.getByRole("cell", { name: "Persisted Partners", exact: true })).toBeVisible();

  const context = await browser.newContext();
  const other = await context.newPage();
  await signIn(other);
  await other.goto("/organizations");
  await other.getByRole("cell", { name: "Persisted Partners", exact: true }).click();
  await expect(other.getByText("Added in one browser, read in another.")).toBeVisible();
  await context.close();
});
