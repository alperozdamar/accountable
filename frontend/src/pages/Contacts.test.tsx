import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { apiError, mockApi } from "../test/api";
import { contacts, sampleRoutes } from "../test/fixtures";
import { renderAt } from "../test/render";

async function shownNames() {
  const table = await screen.findByRole("table", { name: "Contacts" });
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);
}

describe("contacts table", () => {
  it("lists every contact by name, with their organization and status", async () => {
    mockApi(sampleRoutes());
    renderAt("/contacts");
    expect(await shownNames()).toEqual(["Grace Liu", "Omar Haddad", "Rachel Kim"]);
    const rachel = screen.getByRole("row", { name: /Rachel Kim/ });
    expect(within(rachel).getByText("Acme Analytics")).toBeInTheDocument();
    expect(within(rachel).getByText("Customer")).toBeInTheDocument();
  });

  it("sorts by status in the order lead, qualified, customer", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/contacts");
    await shownNames();
    await user.click(screen.getByRole("button", { name: "Status" }));
    expect(await shownNames()).toEqual(["Omar Haddad", "Grace Liu", "Rachel Kim"]);
    await user.click(screen.getByRole("button", { name: "Status" }));
    expect(await shownNames()).toEqual(["Rachel Kim", "Grace Liu", "Omar Haddad"]);
  });

  it("starts with the status filter from the address, and keeps the address in step", async () => {
    mockApi(sampleRoutes());
    const { user, router } = renderAt("/contacts?status=customer");
    expect(await shownNames()).toEqual(["Rachel Kim"]);
    expect(screen.getByRole("button", { name: /Customers/ })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: /Leads/ }));
    expect(router.state.location.search).toBe("?status=lead");
    expect(await shownNames()).toEqual(["Omar Haddad"]);

    await user.click(screen.getByRole("button", { name: /All/ }));
    expect(router.state.location.search).toBe("");
    expect(await shownNames()).toHaveLength(3);
  });

  it("ignores an unknown status in the address", async () => {
    mockApi(sampleRoutes());
    renderAt("/contacts?status=vip");
    expect(await shownNames()).toHaveLength(3);
    expect(screen.getByRole("button", { name: /All/ })).toHaveAttribute("aria-pressed", "true");
  });

  it("says which filter left nothing to show", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/contacts?status=qualified");
    await user.type(await screen.findByRole("searchbox", { name: "Search contacts" }), "rachel");
    expect(screen.getByText("No contacts with this status match.")).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /All/ }));
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "nobody");
    expect(screen.getByText("Nothing matches your search.")).toBeInTheDocument();
  });

  it("opens the contact's page when a row is clicked", async () => {
    mockApi(sampleRoutes());
    const { user, router } = renderAt("/contacts");
    await user.click(await screen.findByText("Grace Liu"));
    expect(router.state.location.pathname).toBe("/contacts/3");
  });

  it("edits a contact in the side panel, prefilled, and saves it", async () => {
    const api = mockApi({ ...sampleRoutes(), "PUT /contacts/:id": contacts[1] });
    const { user } = renderAt("/contacts");
    await user.click(await screen.findByRole("button", { name: "Edit Omar Haddad" }));
    const panel = await screen.findByRole("dialog", { name: "Edit contact" });
    expect(await within(panel).findByLabelText("First name")).toHaveValue("Omar");
    expect(within(panel).getByLabelText("Organization")).toHaveValue("1");

    await user.click(within(panel).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.sent("PUT", "/contacts/2")[0].body).toMatchObject({ first_name: "Omar", organization_id: 1 });
  });

  it("adds a contact from an empty form", async () => {
    const api = mockApi({ ...sampleRoutes(), "POST /contacts": contacts[0] });
    const { user } = renderAt("/contacts");
    await user.click(await screen.findByRole("button", { name: "Add contact" }));
    const panel = await screen.findByRole("dialog", { name: "Add contact" });
    await user.type(await within(panel).findByLabelText("First name"), "Ada");
    await user.type(within(panel).getByLabelText("Last name"), "Lovelace");
    await user.selectOptions(within(panel).getByLabelText("Organization"), "Northwind Health");
    await user.click(within(panel).getByRole("button", { name: "Add contact" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.sent("POST", "/contacts")[0].body).toMatchObject({
      first_name: "Ada",
      last_name: "Lovelace",
      organization_id: 2,
      status: "lead",
    });
  });

  it("deletes a contact after saying what is kept", async () => {
    const api = mockApi({
      ...sampleRoutes(),
      "GET /contacts/:id/delete-impact": { can_delete: true, message: null, deals: 1, activities: 2 },
      "DELETE /contacts/:id": undefined,
    });
    const { user } = renderAt("/contacts");
    await user.click(await screen.findByRole("button", { name: "Delete Rachel Kim" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete contact Rachel Kim?" });
    expect(await within(dialog).findByText("1 deal will be kept, with no main contact.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete contact" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(api.sent("DELETE", "/contacts/1")).toHaveLength(1);
  });

  it("offers to add the first contact when there are none", async () => {
    mockApi({ ...sampleRoutes(), "GET /contacts": [] });
    const { user } = renderAt("/contacts");
    expect(await screen.findByText("No contacts yet.")).toBeInTheDocument();
    const addButtons = screen.getAllByRole("button", { name: "Add contact" });
    await user.click(addButtons[addButtons.length - 1]);
    expect(await screen.findByRole("dialog", { name: "Add contact" })).toBeInTheDocument();
  });

  it("shows a loading message, then the server's message if the list fails", async () => {
    mockApi({ ...sampleRoutes(), "GET /contacts": apiError(500, "The database is unavailable.") });
    renderAt("/contacts");
    expect(screen.getByText("Loading contacts")).toBeInTheDocument();
    expect(await screen.findByText("The database is unavailable.")).toBeInTheDocument();
  });
});
