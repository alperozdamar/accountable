import { screen, waitFor, within } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import type { Activity } from "../api/types";
import { apiError, mockApi } from "../test/api";
import {
  activities,
  activity,
  contactDetail,
  dealDetail,
  deals,
  organizationDetail,
  sampleRoutes,
} from "../test/fixtures";
import { renderAt } from "../test/render";

function details() {
  return screen.getByRole("region", { name: "Details" });
}

function detailValue(term: string) {
  const dt = within(details()).getByText(term, { selector: "dt" });
  return dt.parentElement as HTMLElement;
}

function timelineEntries() {
  return within(screen.getByRole("list", { name: "Timeline" })).getAllByRole("listitem");
}

async function heading(name: string) {
  return screen.findByRole("heading", { level: 1, name });
}

describe("organization page", () => {
  it("shows the organization's details", async () => {
    mockApi(sampleRoutes());
    renderAt("/organizations/1");
    await heading("Acme Analytics");
    expect(within(detailValue("Open pipeline")).getByText("$48,500")).toBeInTheDocument();
    expect(within(detailValue("Open pipeline")).getByText("1 open deal")).toBeInTheDocument();
    expect(within(detailValue("Industry")).getByText("Software")).toBeInTheDocument();
    expect(within(detailValue("Website")).getByRole("link", { name: "acme.example" })).toHaveAttribute(
      "href",
      "https://acme.example",
    );
    expect(within(detailValue("Notes")).getByText("No notes")).toBeInTheDocument();
    expect(document.title).toBe("Acme Analytics · Accountable");
  });

  it("adds https to a website typed without it, and says what isn't set", async () => {
    const bare = { ...organizationDetail(1), website: "acme.example", industry: "", notes: "Prefers email." };
    mockApi({ ...sampleRoutes(), "GET /organizations/:id": bare });
    renderAt("/organizations/1");
    await heading("Acme Analytics");
    expect(within(detailValue("Website")).getByRole("link")).toHaveAttribute("href", "https://acme.example");
    expect(within(detailValue("Industry")).getByText("Not set")).toBeInTheDocument();
    expect(within(detailValue("Notes")).getByText("Prefers email.")).toBeInTheDocument();
    expect(screen.getByText("Organization", { selector: "p" })).toBeInTheDocument();
  });

  it("says when there is no website", async () => {
    mockApi({ ...sampleRoutes(), "GET /organizations/:id": { ...organizationDetail(1), website: "" } });
    renderAt("/organizations/1");
    await heading("Acme Analytics");
    expect(within(detailValue("Website")).getByText("Not set")).toBeInTheDocument();
  });

  it("lists its contacts and deals in small tables that link to each record", async () => {
    mockApi(sampleRoutes());
    renderAt("/organizations/2");
    await heading("Northwind Health");
    const people = screen.getByRole("table", { name: "Contacts" });
    expect(within(people).getByRole("link", { name: "Grace Liu" })).toHaveAttribute("href", "/contacts/3");
    expect(within(people).getByText("Qualified")).toBeInTheDocument();
    const sales = screen.getByRole("table", { name: "Deals" });
    expect(within(sales).getByRole("link", { name: "Quality dashboards" })).toHaveAttribute("href", "/deals/2");
    expect(within(sales).getByText("Late")).toBeInTheDocument();
    expect(within(sales).getByText("$120,000")).toBeInTheDocument();
  });

  it("opens a contact or a deal when its row is clicked", async () => {
    mockApi(sampleRoutes());
    const { user, router } = renderAt("/organizations/1");
    await heading("Acme Analytics");
    await user.click(within(screen.getByRole("table", { name: "Contacts" })).getByText("VP Operations"));
    expect(router.state.location.pathname).toBe("/contacts/1");

    await user.click(await screen.findByRole("link", { name: "Acme Analytics" }));
    await heading("Acme Analytics");
    await user.click(within(screen.getByRole("table", { name: "Deals" })).getByText("$30,000"));
    expect(router.state.location.pathname).toBe("/deals/3");
  });

  it("says when it has no contacts or deals yet", async () => {
    mockApi({ ...sampleRoutes(), "GET /organizations/:id": { ...organizationDetail(1), contacts: [], deals: [] } });
    renderAt("/organizations/1");
    await heading("Acme Analytics");
    expect(screen.getByText("No contacts yet.")).toBeInTheDocument();
    expect(screen.getByText("No deals yet.")).toBeInTheDocument();
    expect(screen.queryByRole("table")).not.toBeInTheDocument();
  });

  it("edits the organization in the side panel, prefilled", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/organizations/1");
    await user.click(await screen.findByRole("button", { name: "Edit organization" }));
    const panel = await screen.findByRole("dialog", { name: "Edit organization" });
    expect(within(panel).getByLabelText("Name")).toHaveValue("Acme Analytics");
    await user.click(within(panel).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("adds a contact already linked to the organization", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/organizations/2");
    await user.click(await screen.findByRole("button", { name: "Add contact" }));
    const panel = await screen.findByRole("dialog", { name: "Add contact" });
    expect(await within(panel).findByLabelText("Organization")).toHaveValue("2");
    await user.click(within(panel).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("adds a deal already linked to the organization", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/organizations/2");
    await user.click(await screen.findByRole("button", { name: "Add deal" }));
    const panel = await screen.findByRole("dialog", { name: "Add deal" });
    expect(await within(panel).findByLabelText(/Organization/)).toHaveValue("2");
    await user.click(within(panel).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("goes back to the list after the organization is deleted", async () => {
    const api = mockApi({
      ...sampleRoutes(),
      "GET /organizations/:id/delete-impact": { can_delete: true, message: null, deals: 0 },
      "DELETE /organizations/:id": undefined,
    });
    const { user, router } = renderAt("/organizations/1");
    await user.click(await screen.findByRole("button", { name: "Delete organization" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete organization Acme Analytics?" });
    await user.click(await within(dialog).findByRole("button", { name: "Delete organization" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/organizations"));
    expect(api.sent("DELETE", "/organizations/1")).toHaveLength(1);
  });

  it("only offers OK when the organization still has contacts", async () => {
    const message = "Acme Analytics has 2 contacts. Move or delete them first.";
    mockApi({ ...sampleRoutes(), "GET /organizations/:id/delete-impact": { can_delete: false, message } });
    const { user, router } = renderAt("/organizations/1");
    await user.click(await screen.findByRole("button", { name: "Delete organization" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Can't delete Acme Analytics" });
    expect(within(dialog).getByText(message)).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "OK" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(router.state.location.pathname).toBe("/organizations/1");
  });

  it("says the organization doesn't exist when the API can't find it", async () => {
    mockApi({ ...sampleRoutes(), "GET /organizations/:id": apiError(404, "Not found.") });
    renderAt("/organizations/99");
    expect(screen.getByText("Loading")).toBeInTheDocument();
    expect(await heading("This organization doesn't exist")).toBeInTheDocument();
    expect(screen.getByText("It may have been deleted.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to organizations" })).toHaveAttribute("href", "/organizations");
  });

  it("shows the server's message for any other failure", async () => {
    mockApi({ ...sampleRoutes(), "GET /organizations/:id": apiError(500, "The database is unavailable.") });
    renderAt("/organizations/1");
    expect(await heading("Something went wrong")).toBeInTheDocument();
    expect(screen.getByText("The database is unavailable.")).toBeInTheDocument();
  });

  it("highlights Organizations in the sidebar", async () => {
    mockApi(sampleRoutes());
    renderAt("/organizations/1");
    await heading("Acme Analytics");
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(within(nav).getByRole("link", { name: "Organizations" })).toHaveAttribute("aria-current", "page");
    expect(within(nav).getByRole("link", { name: "Dashboard" })).not.toHaveAttribute("aria-current");
  });
});

const contactTimeline: Activity[] = [
  activity({
    id: 10,
    type: "note",
    description: "Agreed next steps",
    occurred_at: "2026-12-15T09:00:00",
    contact_id: 1,
    contact_name: "Rachel Kim",
    deal_id: 1,
    deal_name: "Data platform migration",
    follow_up_date: "2099-01-01",
  }),
  activity({
    id: 11,
    type: "email",
    description: "Sent the contract",
    occurred_at: "2026-12-12T09:00:00",
    contact_id: 1,
    contact_name: "Rachel Kim",
    follow_up_date: "2020-01-01",
  }),
  activity({
    id: 12,
    type: "call",
    description: "Intro call",
    occurred_at: "2026-12-10T09:00:00",
    contact_id: 1,
    contact_name: "Rachel Kim",
    follow_up_date: "2020-02-01",
    follow_up_done: true,
  }),
  activity({
    id: 13,
    type: "note",
    description: "Talked about the old pilot",
    occurred_at: "2026-12-01T09:00:00",
    contact_id: 1,
    contact_name: "Rachel Kim",
    deal_name: "Old pilot",
    deal_deleted: true,
  }),
];

function contactRoutes() {
  return {
    ...sampleRoutes(),
    "GET /contacts/:id": (_: unknown, p: Record<string, string>) =>
      Number(p.id) === 1 ? { ...contactDetail(1), timeline: contactTimeline } : contactDetail(Number(p.id)),
  };
}

describe("contact page", () => {
  it("shows the contact's details and a link to their organization", async () => {
    mockApi(sampleRoutes());
    renderAt("/contacts/1");
    await heading("Rachel Kim");
    expect(screen.getByText("VP Operations, Acme Analytics")).toBeInTheDocument();
    expect(within(detailValue("Status")).getByText("Customer")).toBeInTheDocument();
    expect(within(detailValue("Organization")).getByRole("link", { name: "Acme Analytics" })).toHaveAttribute(
      "href",
      "/organizations/1",
    );
    expect(within(detailValue("Email")).getByRole("link")).toHaveAttribute("href", "mailto:rachel@acme.example");
    expect(within(detailValue("Phone")).getByText("+1 555 0101")).toBeInTheDocument();
  });

  it("says which details aren't set", async () => {
    mockApi({ ...sampleRoutes(), "GET /contacts/:id": { ...contactDetail(2), job_title: "" } });
    renderAt("/contacts/2");
    await heading("Omar Haddad");
    for (const term of ["Job title", "Email", "Phone"]) {
      expect(within(detailValue(term)).getByText("Not set")).toBeInTheDocument();
    }
    expect(screen.getByText("No deals yet.")).toBeInTheDocument();
  });

  it("lists their deals with links, marking a late one", async () => {
    mockApi(sampleRoutes());
    renderAt("/contacts/3");
    await heading("Grace Liu");
    const list = screen.getByRole("list", { name: "Deals" });
    expect(within(list).getByRole("link", { name: "Quality dashboards" })).toHaveAttribute("href", "/deals/2");
    expect(within(list).getByText("Late")).toBeInTheDocument();
    expect(within(list).getByText("Negotiation")).toBeInTheDocument();
  });

  it("lists a deal on time without the late label", async () => {
    mockApi(sampleRoutes());
    renderAt("/contacts/1");
    await heading("Rachel Kim");
    const list = screen.getByRole("list", { name: "Deals" });
    expect(within(list).getByText("$48,500")).toBeInTheDocument();
    expect(within(list).queryByText("Late")).not.toBeInTheDocument();
  });

  it("shows the timeline newest first, with each follow-up's state", async () => {
    mockApi(contactRoutes());
    renderAt("/contacts/1");
    await heading("Rachel Kim");
    const entries = timelineEntries();
    const newestFirst = ["Agreed next steps", "Sent the contract", "Intro call", "Talked about the old pilot"];
    newestFirst.forEach((description, i) => expect(entries[i]).toHaveTextContent(description));
    expect(within(entries[0]).getByText(/^Due /)).toBeInTheDocument();
    expect(within(entries[1]).getByText(/^Overdue, /)).toBeInTheDocument();
    expect(within(entries[2]).getByText(/^Done, /)).toBeInTheDocument();
    expect(within(entries[3]).queryByText(/Due|Overdue|Done/)).not.toBeInTheDocument();
  });

  it("links each activity to its deal but not back to the contact", async () => {
    mockApi(contactRoutes());
    renderAt("/contacts/1");
    await heading("Rachel Kim");
    const entries = timelineEntries();
    expect(within(entries[0]).getByRole("link", { name: "Data platform migration" })).toHaveAttribute(
      "href",
      "/deals/1",
    );
    expect(within(entries[0]).queryByRole("link", { name: "Rachel Kim" })).not.toBeInTheDocument();
    expect(within(entries[3]).getByText("deleted deal: Old pilot")).toBeInTheDocument();
    expect(within(entries[0]).getByText("Note")).toBeInTheDocument();
  });

  it("logs an activity linked to the contact", async () => {
    const api = mockApi({ ...contactRoutes(), "POST /activities": activities[0] });
    const { user } = renderAt("/contacts/1");
    await heading("Rachel Kim");
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    const panel = await screen.findByRole("dialog", { name: "Log activity" });
    expect(within(panel).getByText("For Rachel Kim")).toBeInTheDocument();
    await user.type(within(panel).getByLabelText("Description"), "Quick check-in");
    await user.click(within(panel).getByRole("button", { name: "Log activity" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.sent("POST", "/activities")[0].body).toMatchObject({
      description: "Quick check-in",
      contact_id: 1,
      deal_id: null,
    });
  });

  it("offers to log the first activity when the timeline is empty", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/contacts/2");
    await heading("Omar Haddad");
    expect(screen.getByText("No activity yet.")).toBeInTheDocument();
    const logButtons = screen.getAllByRole("button", { name: "Log activity" });
    expect(logButtons).toHaveLength(2);
    await user.click(logButtons[1]);
    expect(await screen.findByRole("dialog", { name: "Log activity" })).toBeInTheDocument();
  });

  it("edits an activity from the timeline, prefilled", async () => {
    const api = mockApi({ ...contactRoutes(), "PUT /activities/:id": contactTimeline[1] });
    const { user } = renderAt("/contacts/1");
    await heading("Rachel Kim");
    await user.click(screen.getByRole("button", { name: "Edit activity: Sent the contract" }));
    const panel = await screen.findByRole("dialog", { name: "Edit activity" });
    expect(within(panel).getByLabelText("Description")).toHaveValue("Sent the contract");
    await user.click(within(panel).getByRole("button", { name: "Save" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.sent("PUT", "/activities/11")[0].body).toMatchObject({
      description: "Sent the contract",
      contact_id: 1,
    });
  });

  it("asks before deleting an activity from the timeline", async () => {
    const api = mockApi({ ...contactRoutes(), "DELETE /activities/:id": undefined });
    const { user } = renderAt("/contacts/1");
    await heading("Rachel Kim");
    await user.click(screen.getByRole("button", { name: "Delete activity: Intro call" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete activity?" });
    expect(within(dialog).getByText(/“Intro call” will be removed from every timeline/)).toBeInTheDocument();
    expect(api.sent("DELETE", "/activities")).toHaveLength(0);

    await user.click(within(dialog).getByRole("button", { name: "Delete activity" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(api.sent("DELETE", "/activities/12")).toHaveLength(1);
  });

  it("keeps the activity when the delete is cancelled", async () => {
    const api = mockApi(contactRoutes());
    const { user } = renderAt("/contacts/1");
    await heading("Rachel Kim");
    await user.click(screen.getByRole("button", { name: "Delete activity: Intro call" }));
    await user.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument());
    expect(api.sent("DELETE", "/activities")).toHaveLength(0);
  });

  it("shows the server's message when an activity can't be deleted", async () => {
    mockApi({ ...contactRoutes(), "DELETE /activities/:id": apiError(500, "The database is unavailable.") });
    const { user } = renderAt("/contacts/1");
    await heading("Rachel Kim");
    await user.click(screen.getByRole("button", { name: "Delete activity: Intro call" }));
    await user.click(await screen.findByRole("button", { name: "Delete activity" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("The database is unavailable.");
  });

  it("edits the contact in the side panel, prefilled", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/contacts/1");
    await user.click(await screen.findByRole("button", { name: "Edit contact" }));
    const panel = await screen.findByRole("dialog", { name: "Edit contact" });
    expect(await within(panel).findByLabelText("Last name")).toHaveValue("Kim");
    await user.click(within(panel).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("adds a deal with the contact and their organization chosen", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/contacts/3");
    await user.click(await screen.findByRole("button", { name: "Add deal" }));
    const panel = await screen.findByRole("dialog", { name: "Add deal" });
    expect(await within(panel).findByLabelText(/Organization/)).toHaveValue("2");
    expect(within(panel).getByLabelText(/Main contact/)).toHaveValue("3");
    await user.click(within(panel).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("goes back to the list after the contact is deleted", async () => {
    mockApi({
      ...sampleRoutes(),
      "GET /contacts/:id/delete-impact": { can_delete: true, message: null, deals: 1, activities: 1 },
      "DELETE /contacts/:id": undefined,
    });
    const { user, router } = renderAt("/contacts/1");
    await user.click(await screen.findByRole("button", { name: "Delete contact" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete contact Rachel Kim?" });
    expect(await within(dialog).findByText("1 activity will be kept, with no contact.")).toBeInTheDocument();
    await user.click(within(dialog).getByRole("button", { name: "Delete contact" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/contacts"));
  });

  it("says the contact doesn't exist when the API can't find it", async () => {
    mockApi({ ...sampleRoutes(), "GET /contacts/:id": apiError(404, "Not found.") });
    renderAt("/contacts/99");
    expect(await heading("This contact doesn't exist")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to contacts" })).toHaveAttribute("href", "/contacts");
  });

  it("highlights Contacts in the sidebar", async () => {
    mockApi(sampleRoutes());
    renderAt("/contacts/1");
    await heading("Rachel Kim");
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(within(nav).getByRole("link", { name: "Contacts" })).toHaveAttribute("aria-current", "page");
  });
});

describe("deal page", () => {
  it("shows the deal's details with links to its organization and contact", async () => {
    mockApi(sampleRoutes());
    renderAt("/deals/2");
    await heading("Quality dashboards");
    expect(screen.getByText("Northwind Health", { selector: "p" })).toBeInTheDocument();
    expect(within(detailValue("Value")).getByText("$120,000")).toBeInTheDocument();
    expect(within(detailValue("Stage")).getByText("Negotiation")).toBeInTheDocument();
    expect(within(detailValue("Probability of close")).getByText("75%")).toBeInTheDocument();
    expect(within(detailValue("Expected revenue")).getByText("$90,000")).toBeInTheDocument();
    expect(within(detailValue("Expected close date")).getByText("Late")).toBeInTheDocument();
    expect(within(detailValue("Organization")).getByRole("link", { name: "Northwind Health" })).toHaveAttribute(
      "href",
      "/organizations/2",
    );
    expect(within(detailValue("Main contact")).getByRole("link", { name: "Grace Liu" })).toHaveAttribute(
      "href",
      "/contacts/3",
    );
  });

  it("shows the close date of a closed deal, and None for missing links", async () => {
    mockApi({
      ...sampleRoutes(),
      "GET /deals/:id": { ...dealDetail(3), organization_id: null, organization_name: null },
    });
    renderAt("/deals/3");
    await heading("200-seat Analytics renewal");
    expect(screen.getByText("No organization")).toBeInTheDocument();
    expect(within(detailValue("Closed")).getByText("Dec 1, 2026")).toBeInTheDocument();
    expect(within(detailValue("Closed")).queryByText("Late")).not.toBeInTheDocument();
    expect(within(detailValue("Organization")).getByText("None")).toBeInTheDocument();
    expect(within(detailValue("Main contact")).getByText("None")).toBeInTheDocument();
  });

  it("shows the timeline newest first, with stage changes that can't be edited or deleted", async () => {
    mockApi(sampleRoutes());
    renderAt("/deals/2");
    await heading("Quality dashboards");
    const [stageChange, email] = timelineEntries();
    expect(within(stageChange).getByText("Moved from Proposal to Negotiation")).toBeInTheDocument();
    expect(within(stageChange).getByText("Stage change")).toBeInTheDocument();
    expect(within(stageChange).queryByRole("button")).not.toBeInTheDocument();
    expect(within(email).getByText("Sent pricing")).toBeInTheDocument();
    expect(within(email).getByRole("link", { name: "Grace Liu" })).toHaveAttribute("href", "/contacts/3");
    expect(within(email).queryByRole("link", { name: "Quality dashboards" })).not.toBeInTheDocument();
    expect(within(email).getByRole("button", { name: "Edit activity: Sent pricing" })).toBeInTheDocument();
  });

  it("shows a stage change without stage labels when the stages are unknown", async () => {
    const bare = activity({ id: 20, type: "stage_change", description: "Stage changed", deal_id: 2 });
    mockApi({ ...sampleRoutes(), "GET /deals/:id": { ...dealDetail(2), timeline: [bare] } });
    renderAt("/deals/2");
    await heading("Quality dashboards");
    const [entry] = timelineEntries();
    expect(within(entry).getByText("Stage changed")).toBeInTheDocument();
    expect(within(entry).queryByText("Negotiation")).not.toBeInTheDocument();
  });

  it("logs an activity linked to the deal", async () => {
    const api = mockApi({ ...sampleRoutes(), "POST /activities": activities[1] });
    const { user } = renderAt("/deals/2");
    await heading("Quality dashboards");
    await user.click(screen.getByRole("button", { name: "Log activity" }));
    const panel = await screen.findByRole("dialog", { name: "Log activity" });
    expect(within(panel).getByText("For Quality dashboards")).toBeInTheDocument();
    await user.type(within(panel).getByLabelText("Description"), "Chased the signature");
    await user.click(within(panel).getByRole("button", { name: "Log activity" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
    expect(api.sent("POST", "/activities")[0].body).toMatchObject({ deal_id: 2, contact_id: null });
  });

  it("edits the deal in the side panel, prefilled", async () => {
    mockApi(sampleRoutes());
    const { user } = renderAt("/deals/1");
    await user.click(await screen.findByRole("button", { name: "Edit deal" }));
    const panel = await screen.findByRole("dialog", { name: "Edit deal" });
    expect(await within(panel).findByLabelText("Name")).toHaveValue(deals[0].name);
    await user.click(within(panel).getByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });

  it("goes back to the list after the deal is deleted", async () => {
    const api = mockApi({
      ...sampleRoutes(),
      "GET /deals/:id/delete-impact": { can_delete: true, message: null, activities: 2 },
      "DELETE /deals/:id": undefined,
    });
    const { user, router } = renderAt("/deals/2");
    await user.click(await screen.findByRole("button", { name: "Delete deal" }));
    const dialog = await screen.findByRole("alertdialog", { name: "Delete deal Quality dashboards?" });
    await user.click(await within(dialog).findByRole("button", { name: "Delete deal" }));
    await waitFor(() => expect(router.state.location.pathname).toBe("/deals"));
    expect(api.sent("DELETE", "/deals/2")).toHaveLength(1);
  });

  it("says the deal doesn't exist when the API can't find it", async () => {
    mockApi({ ...sampleRoutes(), "GET /deals/:id": apiError(404, "Not found.") });
    renderAt("/deals/99");
    expect(await heading("This deal doesn't exist")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Back to deals" })).toHaveAttribute("href", "/deals");
  });

  it("goes back to the deals from the breadcrumb", async () => {
    mockApi(sampleRoutes());
    const { user, router } = renderAt("/deals/1");
    await heading("Data platform migration");
    await user.click(screen.getByRole("link", { name: "Deals", current: false }));
    expect(router.state.location.pathname).toBe("/deals");
  });
});

describe("unknown address", () => {
  it("says there's nothing there and links to the dashboard", async () => {
    mockApi(sampleRoutes());
    renderAt("/nowhere/at/all");
    expect(await heading("Page not found")).toBeInTheDocument();
    expect(screen.getByText("There's nothing at this address.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Go to the dashboard" })).toHaveAttribute("href", "/");
    const nav = screen.getByRole("navigation", { name: "Sections" });
    expect(within(nav).queryByRole("link", { current: "page" })).not.toBeInTheDocument();
  });
});

describe("who added a record", () => {
  it.each([
    ["/organizations/1", "Acme Analytics"],
    ["/contacts/1", "Rachel Kim"],
    ["/deals/2", "Quality dashboards"],
  ])("shows the email and date on %s", async (path, title) => {
    mockApi({
      ...sampleRoutes(),
      "GET /organizations/:id": { ...organizationDetail(1), created_by_email: "sam@example.com" },
      "GET /contacts/:id": { ...contactDetail(1), created_by_email: "sam@example.com" },
      "GET /deals/:id": { ...dealDetail(2), created_by_email: "sam@example.com" },
    });
    renderAt(path);
    await heading(title);
    expect(within(detailValue("Added by")).getByText("sam@example.com")).toBeInTheDocument();
    expect(within(detailValue("Added by")).getByText("Jan 1, 2026")).toBeInTheDocument();
  });

  it("says Sample data for a record the seed made", async () => {
    mockApi(sampleRoutes());
    renderAt("/organizations/1");
    await heading("Acme Analytics");
    expect(within(detailValue("Added by")).getByText("Sample data")).toBeInTheDocument();
  });

  it("names who added each timeline entry, including a stage move", async () => {
    const note = activity({ id: 30, description: "Called back", deal_id: 2, created_by_email: "sam@example.com" });
    const move = activity({
      id: 31,
      type: "stage_change",
      description: "Moved from Proposal to Negotiation",
      deal_id: 2,
      from_stage: "proposal",
      to_stage: "negotiation",
      created_by_email: "kim@example.com",
    });
    mockApi({ ...sampleRoutes(), "GET /deals/:id": { ...dealDetail(2), timeline: [move, note] } });
    renderAt("/deals/2");
    await heading("Quality dashboards");
    const [moveEntry, noteEntry] = timelineEntries();
    expect(within(moveEntry).getByText("kim@example.com")).toBeInTheDocument();
    expect(within(noteEntry).getByText("sam@example.com")).toBeInTheDocument();
  });
});
