import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { apiError, mockApi } from "../test/api";
import { organizations, sampleRoutes } from "../test/fixtures";
import { renderAt } from "../test/render";

async function shownNames() {
  const table = await screen.findByRole("table", { name: "Organizations" });
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);
}

describe("organizations table", () => {
  it("lists every organization by name, with its website, counts and open pipeline", async () => {
    mockApi(sampleRoutes());
    renderAt("/organizations");
    expect(await shownNames()).toEqual(["Acme Analytics", "Northwind Health"]);
    const acme = screen.getByRole("row", { name: /Acme Analytics/ });
    expect(within(acme).getByText("acme.example")).toBeInTheDocument();
    expect(within(acme).getByText("$48,500")).toBeInTheDocument();
    expect(screen.getByText("2 records")).toBeInTheDocument();
  });

  it("shows a blank website when there is none", async () => {
    mockApi({ ...sampleRoutes(), "GET /organizations": [{ ...organizations[0], website: "" }] });
    renderAt("/organizations");
    const row = await screen.findByRole("row", { name: /Acme Analytics/ });
    expect(within(row).queryByText(/example/)).not.toBeInTheDocument();
    expect(screen.getByText("1 record")).toBeInTheDocument();
  });

  it("narrows the rows as the user types in the search box", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/organizations");
    await user.type(await screen.findByRole("searchbox", { name: "Search organizations" }), "HEALTH");
    expect(await shownNames()).toEqual(["Northwind Health"]);
    expect(screen.getByText("1 of 2 shown")).toBeInTheDocument();
  });

  it("says so when nothing matches the search", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/organizations");
    await user.type(await screen.findByRole("searchbox"), "zzz");
    expect(screen.getByText("Nothing matches your search.")).toBeInTheDocument();
  });

  it("sorts by a heading when clicked, and reverses on a second click", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/organizations");
    await shownNames();
    await user.click(screen.getByRole("button", { name: "Name" }));
    expect(screen.getByRole("columnheader", { name: "Name" })).toHaveAttribute("aria-sort", "descending");
    expect(await shownNames()).toEqual(["Northwind Health", "Acme Analytics"]);

    await user.click(screen.getByRole("button", { name: "Open pipeline" }));
    expect(screen.getByRole("columnheader", { name: "Open pipeline" })).toHaveAttribute("aria-sort", "ascending");
    expect(await shownNames()).toEqual(["Acme Analytics", "Northwind Health"]);
    await user.click(screen.getByRole("button", { name: "Open pipeline" }));
    expect(await shownNames()).toEqual(["Northwind Health", "Acme Analytics"]);
  });

  it("opens the organization's page when a row is clicked", async () => {
    mockApi(sampleRoutes());
    const { user, router } = renderAt("/organizations");
    await user.click(await screen.findByText("Northwind Health"));
    expect(router.state.location.pathname).toBe("/organizations/2");
    expect(await screen.findByRole("heading", { level: 1, name: "Northwind Health" })).toBeInTheDocument();
  });

  it("edits a row in the side panel, prefilled, and saves it", async () => {
    const api = mockApi({ ...sampleRoutes(), "PUT /organizations/:id": organizations[0] });
    const { user, router } = renderAt("/organizations");
    await user.click(await screen.findByRole("button", { name: "Edit Acme Analytics" }));
    const panel = await screen.findByRole("dialog", { name: "Edit organization" });
    expect(within(panel).getByLabelText("Name")).toHaveValue("Acme Analytics");
    expect(router.state.location.pathname).toBe("/organizations");

    await user.click(within(panel).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.sent("PUT", "/organizations/1")[0].body).toMatchObject({ name: "Acme Analytics" });
  });

  it("adds an organization from an empty form", async () => {
    const api = mockApi({ ...sampleRoutes(), "POST /organizations": organizations[0] });
    const { user } = renderAt("/organizations");
    await user.click(await screen.findByRole("button", { name: "Add organization" }));
    const panel = await screen.findByRole("dialog", { name: "Add organization" });
    expect(within(panel).getByLabelText("Name")).toHaveValue("");

    await user.type(within(panel).getByLabelText("Name"), "Globex");
    await user.click(within(panel).getByRole("button", { name: "Add organization" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.sent("POST", "/organizations")[0].body).toMatchObject({ name: "Globex" });
  });

  it("deletes a row after asking, and says the deals are kept", async () => {
    const api = mockApi({
      ...sampleRoutes(),
      "GET /organizations/:id/delete-impact": { can_delete: true, message: null, deals: 1 },
      "DELETE /organizations/:id": undefined,
    });
    const { user } = renderAt("/organizations");
    await user.click(await screen.findByRole("button", { name: "Delete Northwind Health" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete organization Northwind Health?" });
    expect(await within(dialog).findByText("1 deal will be kept, with no organization.")).toBeInTheDocument();

    await user.click(within(dialog).getByRole("button", { name: "Delete organization" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(api.sent("DELETE", "/organizations/2")).toHaveLength(1);
  });

  it("offers to add the first organization when there are none", async () => {
    mockApi({ ...sampleRoutes(), "GET /organizations": [] });
    const { user } = renderAt("/organizations");
    expect(await screen.findByText("No organizations yet.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();

    const addButtons = screen.getAllByRole("button", { name: "Add organization" });
    await user.click(addButtons[addButtons.length - 1]);
    expect(await screen.findByRole("dialog", { name: "Add organization" })).toBeInTheDocument();
  });

  it("shows a loading message until the list arrives", async () => {
    mockApi(sampleRoutes());
    renderAt("/organizations");
    expect(screen.getByText("Loading organizations")).toBeInTheDocument();
    await shownNames();
  });

  it("shows the server's message when the list can't be loaded", async () => {
    mockApi({ ...sampleRoutes(), "GET /organizations": apiError(500, "The database is unavailable.") });
    renderAt("/organizations");
    expect(await screen.findByText("The database is unavailable.")).toBeInTheDocument();
  });
});
