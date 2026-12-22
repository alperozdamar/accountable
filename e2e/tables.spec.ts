import { expect, firstColumn, isoDay, startSignedIn, test } from "./fixtures";

test.beforeEach(startSignedIn);

test("organizations: add, search, sort, edit, delete, and every change survives a reload", async ({ page }) => {
  await page.goto("/organizations");
  await expect(page.getByRole("table", { name: "Organizations" }).locator("tbody tr")).toHaveCount(20);

  // Add
  await page.getByRole("button", { name: "Add organization" }).click();
  const panel = page.getByRole("dialog", { name: "Add organization" });
  await panel.getByRole("button", { name: "Add organization" }).click();
  await expect(panel.getByText("Enter the organization's name")).toBeVisible();
  await panel.getByLabel("Name").fill("Zephyr Robotics");
  await panel.getByLabel("Website (optional)").fill("https://zephyr.example");
  await panel.getByLabel("Industry (optional)").selectOption("Manufacturing");
  await panel.getByRole("button", { name: "Add organization" }).click();
  await expect(panel).toBeHidden();
  await expect(page.getByRole("cell", { name: "Zephyr Robotics", exact: true })).toBeVisible();

  // Search
  const search = page.getByRole("searchbox", { name: "Search organizations" });
  await search.fill("ZEPHYR");
  await expect.poll(() => firstColumn(page, "Organizations")).toEqual(["Zephyr Robotics"]);
  await search.fill("logistics");
  await expect.poll(() => firstColumn(page, "Organizations")).toEqual(["Northwind Logistics", "Tidewater Freight"]);
  await search.fill("");

  // Sort: starts by name A to Z; clicking reverses, clicking again goes back.
  await expect.poll(async () => (await firstColumn(page, "Organizations"))[0]).toBe("Arcadia Software");
  await page.getByRole("button", { name: "Name" }).click();
  await expect.poll(async () => (await firstColumn(page, "Organizations"))[0]).toBe("Zephyr Robotics");
  await page.getByRole("button", { name: "Name" }).click();
  await expect.poll(async () => (await firstColumn(page, "Organizations"))[0]).toBe("Arcadia Software");
  await page.getByRole("button", { name: "Open pipeline" }).click();
  await page.getByRole("button", { name: "Open pipeline" }).click();
  await expect.poll(async () => (await firstColumn(page, "Organizations"))[0]).toBe("Brightline Health");

  // Edit
  await page.getByRole("button", { name: "Edit Zephyr Robotics" }).click();
  const edit = page.getByRole("dialog", { name: "Edit organization" });
  await expect(edit.getByLabel("Name")).toHaveValue("Zephyr Robotics");
  await edit.getByLabel("Name").fill("Zephyr Robotics Ltd");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await expect(page.getByRole("cell", { name: "Zephyr Robotics Ltd", exact: true })).toBeVisible();

  // Delete, after confirming
  await page.getByRole("button", { name: "Delete Zephyr Robotics Ltd" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Delete organization Zephyr Robotics Ltd?" });
  await expect(confirm).toContainText("0 deals will be kept, with no organization.");
  await confirm.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByRole("cell", { name: "Zephyr Robotics Ltd", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Delete Zephyr Robotics Ltd" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Delete organization" }).click();
  await expect(page.getByRole("cell", { name: "Zephyr Robotics Ltd", exact: true })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("table", { name: "Organizations" }).locator("tbody tr")).toHaveCount(20);
});

test("an organization with contacts can't be deleted, and the message says why", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("button", { name: "Delete Northwind Logistics" }).click();
  const dialog = page.getByRole("alertdialog", { name: "Can't delete Northwind Logistics" });
  await expect(dialog).toContainText(
    "Northwind Logistics has 3 contacts. Move them to another organization or delete them first.",
  );
  await expect(dialog.getByRole("button", { name: "Delete organization" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "OK" }).click();
  await expect(dialog).toBeHidden();
  await page.reload();
  await expect(page.getByRole("cell", { name: "Northwind Logistics", exact: true })).toBeVisible();
});

test("contacts: add, search, sort, filter by status, edit, delete", async ({ page }) => {
  await page.goto("/contacts");
  await expect(page.getByRole("table", { name: "Contacts" }).locator("tbody tr")).toHaveCount(60);

  await page.getByRole("button", { name: "Add contact" }).click();
  const panel = page.getByRole("dialog", { name: "Add contact" });
  await panel.getByLabel("First name").fill("Fiona");
  await panel.getByLabel("Last name").fill("Gale");
  await panel.getByRole("button", { name: "Add contact" }).click();
  await expect(panel.locator(".error", { hasText: "Choose an organization" })).toBeVisible();
  await panel.getByLabel("Organization").selectOption("Bluebird Analytics");
  await panel.getByLabel("Job title (optional)").fill("VP Operations");
  await panel.getByLabel("Email (optional)").fill("fiona.gale@bluebirdanalytics.io");
  await expect(panel.getByLabel("Status")).toHaveValue("lead");
  await panel.getByRole("button", { name: "Add contact" }).click();
  await expect(panel).toBeHidden();

  const search = page.getByRole("searchbox", { name: "Search contacts" });
  await search.fill("fiona");
  await expect.poll(() => firstColumn(page, "Contacts")).toEqual(["Fiona Gale"]);
  await search.fill("bluebird");
  await expect.poll(() => firstColumn(page, "Contacts")).toHaveLength(4);
  await search.fill("");

  await expect.poll(async () => (await firstColumn(page, "Contacts"))[0]).toBe("Aisha Bello");
  await page.getByRole("button", { name: "Name" }).click();
  await expect.poll(async () => (await firstColumn(page, "Contacts"))[0]).toBe("Zoe Hamilton");

  // Filter by status, with counts
  const filters = page.getByRole("group", { name: "Filter by status" });
  await expect(filters.getByRole("button", { name: /All/ })).toContainText("61");
  await expect(filters.getByRole("button", { name: /Leads/ })).toContainText("27");
  const customers = Number(
    (await filters.getByRole("button", { name: /Customers/ }).textContent())!.replace(/\D/g, ""),
  );
  await filters.getByRole("button", { name: /Customers/ }).click();
  await expect(filters.getByRole("button", { name: /Customers/ })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("table", { name: "Contacts" }).locator("tbody tr")).toHaveCount(customers);
  const statuses = await page
    .getByRole("table", { name: "Contacts" })
    .locator("tbody td:nth-child(6)")
    .allTextContents();
  expect(new Set(statuses)).toEqual(new Set(["Customer"]));
  await search.fill("northwind");
  await expect(page.getByRole("table", { name: "Contacts" }).locator("tbody tr")).toHaveCount(2);
  await search.fill("");
  await filters.getByRole("button", { name: /All/ }).click();

  // Edit
  await page.getByRole("button", { name: "Edit Fiona Gale" }).click();
  const edit = page.getByRole("dialog", { name: "Edit contact" });
  await edit.getByLabel("Status").selectOption("customer");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await page.getByRole("searchbox", { name: "Search contacts" }).fill("fiona");
  await expect(page.getByRole("table", { name: "Contacts" }).locator("tbody tr").first()).toContainText("Customer");

  // Delete
  await page.getByRole("button", { name: "Delete Fiona Gale" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Delete contact Fiona Gale?" });
  await expect(confirm).toContainText("0 deals will be kept, with no main contact.");
  await expect(confirm).toContainText("0 activities will be kept, with no contact.");
  await confirm.getByRole("button", { name: "Delete contact" }).click();
  await expect(page.getByText("Nothing matches your search.")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("table", { name: "Contacts" }).locator("tbody tr")).toHaveCount(60);
});

test("deleting a contact says what happens to their deals and activities", async ({ page }) => {
  await page.goto("/contacts/1");
  await page.getByRole("button", { name: "Delete contact" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Delete contact Maya Okafor?" });
  await expect(confirm).toContainText("1 deal will be kept, with no main contact.");
  await expect(confirm).toContainText("4 activities will be kept, with no contact.");
  await confirm.getByRole("button", { name: "Delete contact" }).click();
  await expect(page).toHaveURL(/\/contacts$/);
  await page.goto("/deals/11");
  await expect(page.getByText("Main contact")).toBeVisible();
  await expect(page.locator(".details").getByText("None")).toBeVisible();
});

test("deals: add, search, sort, edit, delete, late deals marked", async ({ page }) => {
  await page.goto("/deals");
  const table = page.getByRole("table", { name: "Deals" });
  await expect(table.locator("tbody tr")).toHaveCount(45);
  await expect(table.locator(".late-label")).toHaveCount(5);

  await page.getByRole("button", { name: "Add deal" }).click();
  const panel = page.getByRole("dialog", { name: "Add deal" });
  await panel.getByLabel("Name").fill("Premium support plan");
  await panel.getByLabel("Organization (optional)").selectOption("Arcadia Software");
  await panel.getByLabel("Main contact (optional)").selectOption("Ben Archer");
  await panel.getByLabel("Value in US dollars").fill("15000");
  await panel.getByLabel("Expected close date").fill(isoDay(40));
  await panel.getByRole("button", { name: "Add deal" }).click();
  await expect(panel).toBeHidden();

  const search = page.getByRole("searchbox", { name: "Search deals" });
  await search.fill("premium support");
  const row = table.locator("tbody tr").first();
  await expect(row).toContainText("Arcadia Software");
  await expect(row).toContainText("Ben Archer");
  await expect(row).toContainText("New");
  await expect(row).toContainText("$15,000");
  await expect(row).toContainText("10%");
  await expect(row).toContainText("$1,500");
  await search.fill("");

  await page.getByRole("button", { name: "Value" }).click();
  await expect.poll(async () => (await firstColumn(page, "Deals"))[0]).toBe("Spa booking integration");
  await page.getByRole("button", { name: "Value" }).click();
  await expect.poll(async () => (await firstColumn(page, "Deals"))[0]).toBe("Enterprise license, 3 years");

  await page.getByRole("button", { name: "Edit Premium support plan" }).click();
  const edit = page.getByRole("dialog", { name: "Edit deal" });
  await edit.getByLabel("Value in US dollars").fill("18000");
  await edit.getByRole("button", { name: "Save" }).click();
  await expect(edit).toBeHidden();
  await page.reload();
  await page.getByRole("searchbox", { name: "Search deals" }).fill("premium support");
  await expect(table.locator("tbody tr").first()).toContainText("$18,000");

  await page.getByRole("button", { name: "Delete Premium support plan" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Delete deal Premium support plan?" });
  await expect(confirm).toContainText("0 activities will be kept, with no deal.");
  await confirm.getByRole("button", { name: "Delete deal" }).click();
  await page.reload();
  await expect(table.locator("tbody tr")).toHaveCount(45);
});

test("each record's page shows the records it's linked to", async ({ page }) => {
  await page.goto("/organizations");
  await page.getByRole("cell", { name: "Northwind Logistics", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Northwind Logistics", level: 1 })).toBeVisible();
  const contacts = page.getByRole("table", { name: "Contacts" });
  await expect(contacts.locator("tbody tr")).toHaveCount(3);
  const deals = page.getByRole("table", { name: "Deals" });
  await expect(deals).toContainText("200-seat Analytics renewal");

  await contacts.getByRole("link", { name: "Maya Okafor" }).click();
  await expect(page.getByRole("heading", { name: "Maya Okafor", level: 1 })).toBeVisible();
  await expect(page.locator(".details").getByRole("link", { name: "Northwind Logistics" })).toBeVisible();
  await expect(page.getByRole("list", { name: "Deals" })).toContainText("200-seat Analytics renewal");
  await expect(page.getByRole("list", { name: "Timeline" })).toBeVisible();

  await page.getByRole("list", { name: "Deals" }).getByRole("link", { name: "200-seat Analytics renewal" }).click();
  await expect(page.getByRole("heading", { name: "200-seat Analytics renewal", level: 1 })).toBeVisible();
  await expect(page.locator(".details").getByRole("link", { name: "Northwind Logistics" })).toBeVisible();
  await expect(page.locator(".details").getByRole("link", { name: "Maya Okafor" })).toBeVisible();
});

test("the contact form shows the organization the contact already has", async ({ page }) => {
  // Each page is loaded fresh, so the organization list isn't cached yet when the form opens.
  const organization = (dialog: ReturnType<typeof page.getByRole>) =>
    dialog.getByLabel("Organization").locator("option:checked");

  await page.goto("/contacts");
  await page.getByRole("button", { name: "Edit Maya Okafor" }).click();
  let edit = page.getByRole("dialog", { name: "Edit contact" });
  await expect(organization(edit)).toHaveText("Northwind Logistics");
  await edit.getByRole("button", { name: "Cancel" }).click();

  await page.goto("/contacts");
  await page.getByRole("cell", { name: "Maya Okafor", exact: true }).click();
  await page.getByRole("button", { name: "Edit contact" }).click();
  edit = page.getByRole("dialog", { name: "Edit contact" });
  await expect(organization(edit)).toHaveText("Northwind Logistics");
  await edit.getByRole("button", { name: "Cancel" }).click();

  await page.goto("/organizations");
  await page.getByRole("cell", { name: "Tidewater Freight", exact: true }).click();
  await page.getByRole("button", { name: "Add contact" }).click();
  const add = page.getByRole("dialog", { name: "Add contact" });
  await expect(organization(add)).toHaveText("Tidewater Freight");
});
