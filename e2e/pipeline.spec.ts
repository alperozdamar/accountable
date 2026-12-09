import { apiGet, drag, expect, isoDay, keyboardMove, reseed, test } from "./fixtures";

test.beforeEach(reseed);

const order = (page: import("@playwright/test").Page, stage: string) =>
  page.locator(`[data-stage="${stage}"] .cards .card`).evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.dealId));

test("dragging a card to another column changes its stage and probability, totals first", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.getByTestId("count-qualified")).toHaveText("5");
  await expect(page.getByTestId("board-open")).toHaveText("$1,640,500");
  await expect(page.getByTestId("board-expected")).toHaveText("$737,875");

  // Hold the server's reply back, to see the board change before it arrives.
  let release: () => void = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route("**/api/deals/*/move", async (route) => {
    await held;
    await route.continue();
  });

  // Deal 1: Meridian — Campus analytics pilot, $18,000 in New.
  await drag(page, page.getByTestId("card-1"), page.locator('[data-stage="qualified"] .cards'), "bottom");
  await expect(page.locator('[data-stage="qualified"]').getByTestId("card-1")).toBeVisible();
  await expect(page.getByTestId("count-new")).toHaveText("4");
  await expect(page.getByTestId("count-qualified")).toHaveText("6");
  await expect(page.getByTestId("total-qualified")).toHaveText("$485,000");
  await expect(page.getByTestId("expected-qualified")).toHaveText("$121,250");
  await expect(page.getByTestId("board-open")).toHaveText("$1,640,500");
  await expect(page.getByTestId("board-expected")).toHaveText("$740,575");
  expect((await apiGet<{ stage: string }>("/deals/1")).stage).toBe("new");

  const reply = page.waitForResponse("**/api/deals/1/move");
  release();
  await reply;
  await expect.poll(async () => (await apiGet<{ stage: string; probability: number }>("/deals/1")).probability).toBe(25);

  await page.getByRole("navigation", { name: "Sections" }).getByRole("link", { name: "Deals", exact: true }).click();
  await page.getByRole("searchbox", { name: "Search deals" }).fill("campus analytics");
  const row = page.getByRole("table", { name: "Deals" }).locator("tbody tr").first();
  await expect(row).toContainText("Qualified");
  await expect(row).toContainText("25%");

  await page.goto("/pipeline");
  await expect(page.locator('[data-stage="qualified"]').getByTestId("card-1")).toBeVisible();
  await expect(page.getByTestId("board-expected")).toHaveText("$740,575");
});

test("a card dropped higher or lower in its own column stays there after a reload", async ({ page }) => {
  await page.goto("/pipeline");
  expect(await order(page, "new")).toEqual(["1", "2", "3", "4", "5"]);
  await drag(page, page.getByTestId("card-1"), page.getByTestId("card-3"), "bottom");
  await expect.poll(() => order(page, "new")).not.toEqual(["1", "2", "3", "4", "5"]);
  const after = await order(page, "new");
  expect(after.slice(0, 2)).toEqual(["2", "3"]);
  const saved = async () => {
    const board = await apiGet<{ columns: { stage: string; deals: { id: number }[] }[] }>("/pipeline");
    return board.columns.find((c) => c.stage === "new")!.deals.map((d) => String(d.id));
  };
  await expect.poll(saved).toEqual(after);
  await page.reload();
  await expect(page.getByTestId("card-1")).toBeVisible();
  expect(await order(page, "new")).toEqual(after);
  expect(await page.getByTestId("board-open").textContent()).toBe("$1,640,500");
});

test("moving a card from the keyboard", async ({ page }) => {
  await page.goto("/pipeline");
  // Deal 6: Kestrel — Shop floor reporting, Qualified.
  await keyboardMove(page, 6, ["ArrowRight"], "proposal");
  await expect.poll(async () => (await apiGet<{ stage: string }>("/deals/6")).stage).toBe("proposal");
  expect((await apiGet<{ probability: number }>("/deals/6")).probability).toBe(50);

  // Escape cancels.
  await page.getByTestId("card-7").focus();
  await page.keyboard.press("Space");
  await expect(page.locator(".card.lifted")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("Escape");
  await expect(page.locator('[data-stage="qualified"]').getByTestId("card-7")).toBeVisible();
  expect((await apiGet<{ stage: string }>("/deals/7")).stage).toBe("qualified");

  // Enter opens the deal.
  await page.getByTestId("card-7").focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/deals\/7$/);
});

test("adding a deal in a column starts it at that stage, at the top", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByRole("button", { name: "Add deal in Proposal" }).click();
  const panel = page.getByRole("dialog", { name: "Add deal" });
  await expect(panel.getByLabel("Stage")).toHaveValue("proposal");
  await expect(panel.getByLabel("Probability of close (%)")).toHaveValue("50");
  await panel.getByLabel("Name").fill("Lumen — Store staffing analytics");
  await panel.getByLabel("Organization (optional)").selectOption("Lumen Retail Group");
  await panel.getByLabel("Value in US dollars").fill("61000");
  await panel.getByLabel("Expected close date").fill(isoDay(50));
  await panel.getByRole("button", { name: "Add deal" }).click();
  await expect(panel).toBeHidden();
  const first = page.locator('[data-stage="proposal"] .cards .card').first();
  await expect(first).toContainText("Lumen — Store staffing analytics");
  await expect(first).toContainText("$61,000");
  await expect(page.getByTestId("count-proposal")).toHaveText("6");
});

test("late cards are marked, and Won and Lost link to older deals", async ({ page }) => {
  await page.goto("/pipeline");
  await expect(page.locator(".card.late")).toHaveCount(5);
  await expect(page.locator(".card.late").first()).toContainText("Late,");
  await expect(page.getByTestId("board-late")).toHaveText("5");
  const won = page.locator('[data-stage="won"]');
  await expect(won).toContainText("Last 90 days");
  await won.getByRole("link", { name: "See in Deals" }).click();
  await expect(page).toHaveURL(/\/deals\?stage=won$/);
  await expect(page.getByRole("table", { name: "Deals" }).locator("tbody tr")).toHaveCount(13);
});

test("clicking a card opens the deal", async ({ page }) => {
  await page.goto("/pipeline");
  await page.getByTestId("card-11").click();
  await expect(page.getByRole("heading", { name: "Northwind — 200-seat Analytics renewal", level: 1 })).toBeVisible();
});
