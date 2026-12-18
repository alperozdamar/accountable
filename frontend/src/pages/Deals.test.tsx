import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { apiError, mockApi } from "../test/api";
import { deals, sampleRoutes } from "../test/fixtures";
import { renderAt } from "../test/render";

async function shownNames() {
  const table = await screen.findByRole("table", { name: "Deals" });
  return within(table)
    .getAllByRole("row")
    .slice(1)
    .map((row) => within(row).getAllByRole("cell")[0].textContent);
}

function stageFilter() {
  return screen.getByRole("group", { name: "Filter by stage" });
}

describe("deals table", () => {
  it("lists deals in stage order, with links to their organization and contact", async () => {
    mockApi(sampleRoutes());
    renderAt("/deals");
    expect(await shownNames()).toEqual(["Data platform migration", "Quality dashboards", "200-seat Analytics renewal"]);
    const migration = screen.getByRole("row", { name: /Data platform migration/ });
    expect(within(migration).getByRole("link", { name: "Acme Analytics" })).toHaveAttribute("href", "/organizations/1");
    expect(within(migration).getByRole("link", { name: "Rachel Kim" })).toHaveAttribute("href", "/contacts/1");
    expect(within(migration).getByText("$48,500")).toBeInTheDocument();
    expect(within(migration).getByText("50%")).toBeInTheDocument();
  });

  it("shows None for a deal with no organization or contact", async () => {
    mockApi({ ...sampleRoutes(), "GET /deals": [{ ...deals[2], organization_id: null, organization_name: null }] });
    renderAt("/deals");
    const row = await screen.findByRole("row", { name: /renewal/ });
    expect(within(row).getAllByText("None")).toHaveLength(2);
    expect(within(row).queryByRole("link")).not.toBeInTheDocument();
  });

  it("marks a late deal's close date as late", async () => {
    mockApi(sampleRoutes());
    renderAt("/deals");
    const late = await screen.findByRole("row", { name: /Quality dashboards/ });
    expect(within(late).getByText("Late")).toBeInTheDocument();
    expect(within(late).getByText("Nov 20, 2026")).toBeInTheDocument();
    const onTime = screen.getByRole("row", { name: /Data platform migration/ });
    expect(within(onTime).queryByText("Late")).not.toBeInTheDocument();
  });

  it("counts the deals in each stage", async () => {
    mockApi(sampleRoutes());
    renderAt("/deals");
    await shownNames();
    expect(within(stageFilter()).getByRole("button", { name: "All 3" })).toHaveAttribute("aria-pressed", "true");
    expect(within(stageFilter()).getByRole("button", { name: "Negotiation 1" })).toBeInTheDocument();
    expect(within(stageFilter()).getByRole("button", { name: "Lost 0" })).toBeInTheDocument();
  });

  it("filters by stage from the address, together with the search", async () => {
    mockApi(sampleRoutes());
    const { user, router } = renderAt("/deals?stage=won");
    expect(await shownNames()).toEqual(["200-seat Analytics renewal"]);
    expect(within(stageFilter()).getByRole("button", { name: "Won 1" })).toHaveAttribute("aria-pressed", "true");

    await user.type(screen.getByRole("searchbox", { name: "Search deals" }), "quality");
    expect(screen.getByText("No Won deals match.")).toBeInTheDocument();

    await user.click(within(stageFilter()).getByRole("button", { name: "Negotiation 1" }));
    expect(router.state.location.search).toBe("?stage=negotiation");
    expect(await shownNames()).toEqual(["Quality dashboards"]);

    await user.click(within(stageFilter()).getByRole("button", { name: "All 3" }));
    expect(router.state.location.search).toBe("");
    await user.clear(screen.getByRole("searchbox"));
    await user.type(screen.getByRole("searchbox"), "nothing like this");
    expect(screen.getByText("Nothing matches your search.")).toBeInTheDocument();
  });

  it("ignores an unknown stage in the address", async () => {
    mockApi(sampleRoutes());
    renderAt("/deals?stage=maybe");
    expect(await shownNames()).toHaveLength(3);
  });

  it("sorts by a heading when clicked, and reverses on a second click", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/deals");
    await shownNames();
    await user.click(screen.getByRole("button", { name: "Value" }));
    expect(await shownNames()).toEqual(["200-seat Analytics renewal", "Data platform migration", "Quality dashboards"]);
    await user.click(screen.getByRole("button", { name: "Value" }));
    expect(screen.getByRole("columnheader", { name: "Value" })).toHaveAttribute("aria-sort", "descending");
    expect(await shownNames()).toEqual(["Quality dashboards", "Data platform migration", "200-seat Analytics renewal"]);
  });

  it("opens the deal's page when a row is clicked", async () => {
    mockApi(sampleRoutes());
    const { user, router } = renderAt("/deals");
    await user.click(await screen.findByText("Quality dashboards"));
    expect(router.state.location.pathname).toBe("/deals/2");
  });

  it("follows an organization link without opening the deal", async () => {
    mockApi(sampleRoutes());
    const { user, router } = renderAt("/deals");
    const row = await screen.findByRole("row", { name: /Quality dashboards/ });
    await user.click(within(row).getByRole("link", { name: "Northwind Health" }));
    expect(router.state.location.pathname).toBe("/organizations/2");
  });

  it("follows a contact link without opening the deal", async () => {
    mockApi(sampleRoutes());
    const { user, router } = renderAt("/deals");
    const row = await screen.findByRole("row", { name: /Quality dashboards/ });
    await user.click(within(row).getByRole("link", { name: "Grace Liu" }));
    expect(router.state.location.pathname).toBe("/contacts/3");
  });

  it("edits a deal in the side panel, prefilled, and saves it", async () => {
    const api = mockApi({ ...sampleRoutes(), "PUT /deals/:id": deals[0] });
    const { user } = renderAt("/deals");
    await user.click(await screen.findByRole("button", { name: "Edit Data platform migration" }));
    const panel = await screen.findByRole("dialog", { name: "Edit deal" });
    expect(await within(panel).findByLabelText("Name")).toHaveValue("Data platform migration");
    expect(within(panel).getByLabelText("Value in US dollars")).toHaveValue("48500");

    await user.click(within(panel).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.sent("PUT", "/deals/1")[0].body).toMatchObject({ name: "Data platform migration", value: 48_500 });
  });

  it("adds a deal from an empty form", async () => {
    const api = mockApi({ ...sampleRoutes(), "POST /deals": deals[0] });
    const { user } = renderAt("/deals");
    await user.click(await screen.findByRole("button", { name: "Add deal" }));
    const panel = await screen.findByRole("dialog", { name: "Add deal" });
    const name = await within(panel).findByLabelText("Name");
    expect(name).toHaveValue("");
    await user.type(name, "Pilot");
    await user.type(within(panel).getByLabelText("Value in US dollars"), "5000");
    await user.type(within(panel).getByLabelText("Expected close date"), "2027-02-01");
    await user.click(within(panel).getByRole("button", { name: "Add deal" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.sent("POST", "/deals")[0].body).toMatchObject({ name: "Pilot", value: 5000, close_date: "2027-02-01" });
  });

  it("deletes a deal after saying its activities are kept", async () => {
    const api = mockApi({
      ...sampleRoutes(),
      "GET /deals/:id/delete-impact": { can_delete: true, message: null, activities: 2 },
      "DELETE /deals/:id": undefined,
    });
    const { user } = renderAt("/deals");
    await user.click(await screen.findByRole("button", { name: "Delete Quality dashboards" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete deal Quality dashboards?" });
    expect(await within(dialog).findByText("2 activities will be kept, with no deal.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete deal" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(api.sent("DELETE", "/deals/2")).toHaveLength(1);
  });

  it("offers to add the first deal when there are none", async () => {
    mockApi({ ...sampleRoutes(), "GET /deals": [] });
    const { user } = renderAt("/deals");
    expect(await screen.findByText("No deals yet.")).toBeInTheDocument();
    expect(within(stageFilter()).getByRole("button", { name: "All 0" })).toBeInTheDocument();
    const addButtons = screen.getAllByRole("button", { name: "Add deal" });
    await user.click(addButtons[addButtons.length - 1]);
    expect(await screen.findByRole("dialog", { name: "Add deal" })).toBeInTheDocument();
  });

  it("shows a loading message, then the server's message if the list fails", async () => {
    mockApi({ ...sampleRoutes(), "GET /deals": apiError(500, "The database is unavailable.") });
    renderAt("/deals");
    expect(screen.getByText("Loading deals")).toBeInTheDocument();
    expect(await screen.findByText("The database is unavailable.")).toBeInTheDocument();
  });
});
