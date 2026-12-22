import { apiGet, expect, isoDay, keyboardMove, startSignedIn, test } from "./fixtures";

test.beforeEach(startSignedIn);

const moneyNumber = (text: string | null) => Number((text ?? "").replace(/[^0-9]/g, ""));

test("opening the app lands on the dashboard with sample data, both charts and the funnel", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "Dashboard", level: 1 })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Dashboard", exact: true }),
  ).toHaveClass(/active/);
  for (const tile of ["open", "expected", "won", "rate"]) {
    await expect(page.getByTestId(`tile-${tile}`)).toBeVisible();
  }
  await expect(page.getByTestId("tile-open")).toContainText("20 open deals");
  await expect(page.getByTestId("tile-rate")).toContainText("13 won, 12 lost in 12 months");
  await expect(page.getByTestId("revenue-chart").locator(".recharts-line-curve")).toBeVisible();
  await expect(page.getByTestId("deals-chart").locator(".recharts-bar-rectangle").first()).toBeVisible();
  await expect(page.getByTestId("funnel").locator(".frow")).toHaveCount(5);
  await expect(page.getByTestId("recent-activity").locator("li")).toHaveCount(10);
  await expect(page.getByTestId("follow-ups")).toContainText("Overdue");
  await expect(page.getByTestId("follow-ups")).toContainText("Due");
});

test("the figures match the API", async ({ page }) => {
  const dash = await apiGet<{ tiles: { open_pipeline: { value: number }; expected_revenue: number } }>("/dashboard");
  await page.goto("/");
  expect(moneyNumber(await page.getByTestId("tile-open").locator(".big").textContent())).toBe(
    dash.tiles.open_pipeline.value,
  );
  expect(moneyNumber(await page.getByTestId("tile-expected").locator(".big").textContent())).toBe(
    Math.round(dash.tiles.expected_revenue),
  );
});

test("winning a deal on the board raises Won this month", async ({ page }) => {
  await page.goto("/");
  const before = moneyNumber(await page.getByTestId("tile-won").locator(".big").textContent());

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Pipeline", exact: true }).click();
  // Deal 20, Quality dashboards, $33,000 in Negotiation: move it to Won by keyboard.
  await keyboardMove(page, 20, ["ArrowRight"], "won");
  await expect(page.locator('[data-stage="won"]').getByTestId("card-20")).toBeVisible();
  await expect.poll(async () => (await apiGet<{ stage: string }>("/deals/20")).stage).toBe("won");

  await page
    .getByRole("navigation", { name: "Sections" })
    .getByRole("link", { name: "Dashboard", exact: true })
    .click();
  await expect(page.getByTestId("tile-won").locator(".big")).toHaveText(`$${(before + 33000).toLocaleString("en-US")}`);
  await expect(page.getByTestId("recent-activity").locator("li").first()).toContainText(
    "Moved from Negotiation to Won",
  );
});

test("a new follow-up shows on the dashboard and leaves when marked done", async ({ page }) => {
  await page.goto("/contacts/2");
  await page.getByRole("button", { name: "Log activity" }).first().click();
  await page.getByLabel("Description").fill("Send the onboarding plan to Daniel");
  await page.getByLabel("Follow-up date (optional)").fill(isoDay(3));
  await page.getByRole("dialog").getByRole("button", { name: "Log activity" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();

  await page
    .getByRole("navigation", { name: "Sections" })
    .getByRole("link", { name: "Dashboard", exact: true })
    .click();
  const item = page.getByTestId("follow-ups").locator("li", { hasText: "Send the onboarding plan to Daniel" });
  await expect(item).toBeVisible();
  await expect(item).toContainText("Daniel Brooks");
  await item.getByRole("checkbox").check();
  await expect(item).toHaveCount(0);
  await expect(page.getByText("Follow-up marked done.")).toBeVisible();
});
