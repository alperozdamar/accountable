import { fireEvent, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Dashboard } from "../api/types";
import { apiError, mockApi, type Routes } from "../test/api";
import { activity, dashboard, sampleRoutes } from "../test/fixtures";
import { renderAt } from "../test/render";

function openDashboard(routes: Routes = {}) {
  const api = mockApi({ ...sampleRoutes(), ...routes });
  const session = renderAt("/");
  return { api, ...session };
}

function withData(changes: Partial<Dashboard>): Routes {
  return { "GET /dashboard": { ...dashboard, ...changes } };
}

const region = (name: string | RegExp) => screen.getByRole("region", { name });
const followUps = () => region(/^Follow-ups/);
const recentActivity = () => region("Recent activity");

// Overdue and upcoming, and "Today" or "Yesterday", depend on today's date: fix it to the
// fixtures' today. Only Date is faked, so timers and user events run as usual.
beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-17T12:00:00"));
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the dashboard", () => {
  it("shows a loading message until the figures arrive", async () => {
    let send!: (value: unknown) => void;
    openDashboard({ "GET /dashboard": () => new Promise((resolve) => (send = resolve)) });
    expect(screen.getByText("Loading the dashboard")).toBeInTheDocument();
    await vi.waitFor(() => expect(send).toBeDefined()); // the request waits for the session first
    send(dashboard);
    expect(await screen.findByRole("region", { name: "Open pipeline" })).toBeInTheDocument();
  });

  it("shows the error when the figures can't be loaded", async () => {
    openDashboard({ "GET /dashboard": apiError(500, "The database is unavailable.") });
    expect(await screen.findByText("The database is unavailable.")).toBeInTheDocument();
  });

  it("dates the page with the server's today", async () => {
    openDashboard();
    expect(await screen.findByText("Thursday 17 December 2026")).toBeInTheDocument();
  });

  it("shows the four summary tiles", async () => {
    openDashboard();
    await screen.findByRole("region", { name: "Open pipeline" });
    expect(region("Open pipeline")).toHaveTextContent("$168,500");
    expect(region("Open pipeline")).toHaveTextContent("2 open deals");
    expect(region("Expected revenue")).toHaveTextContent("$114,250");
    expect(region("Won this month")).toHaveTextContent("$30,000");
    expect(region("Won this month")).toHaveTextContent("1 deal so far in December");
    expect(region("Win rate")).toHaveTextContent("60%");
    expect(region("Win rate")).toHaveTextContent("3 won, 2 lost in 12 months");
  });

  it("says no deals closed when there is no win rate", async () => {
    openDashboard(withData({ tiles: { ...dashboard.tiles, win_rate: { rate: null, won: 0, lost: 0 } } }));
    await screen.findByRole("region", { name: "Win rate" });
    expect(region("Win rate")).toHaveTextContent("No deals closed");
    expect(region("Win rate")).toHaveTextContent("0 won, 0 lost in 12 months");
  });

  it("has the revenue and deals-won charts", async () => {
    openDashboard();
    expect(await screen.findByRole("region", { name: /Revenue won/ })).toBeInTheDocument();
    expect(region(/Deals won/)).toBeInTheDocument();
  });

  it("draws the charts when no deals were won all year", async () => {
    const quiet = dashboard.monthly.map((m) => ({ ...m, won_value: 0, won_count: 0 }));
    openDashboard(withData({ monthly: quiet }));
    expect(await screen.findByRole("region", { name: /Revenue won/ })).toBeInTheDocument();
  });

  it("shows the funnel's deals and value for each stage", async () => {
    openDashboard();
    await screen.findByRole("region", { name: /Sales funnel/ });
    const funnel = region(/Sales funnel/);
    expect(funnel).toHaveTextContent("New$199k 3 deals");
    expect(funnel).toHaveTextContent("Negotiation$150k 2 deals");
    expect(funnel).toHaveTextContent("Won$30k 1 deal");
  });

  it("shows the open pipeline by stage, with expected revenue", async () => {
    openDashboard();
    await screen.findByRole("region", { name: "Open pipeline by stage" });
    const byStage = region("Open pipeline by stage");
    expect(byStage).toHaveTextContent("Proposal");
    expect(byStage).toHaveTextContent("$48,500");
    expect(byStage).toHaveTextContent("Expected $24,250 at 50%");
    expect(byStage).toHaveTextContent("Expected $90,000 at 75%");
    expect(within(byStage).getAllByLabelText("0 deals")).toHaveLength(2);
  });

  it("opens the deal form from Add deal", async () => {
    const { user } = openDashboard();
    await screen.findByRole("region", { name: "Open pipeline" });
    await user.click(screen.getByRole("button", { name: "Add deal" }));
    const dialog = await screen.findByRole("dialog", { name: "Add deal" });
    expect(await within(dialog).findByLabelText("Stage")).toHaveValue("new");
    await user.click(within(dialog).getByRole("button", { name: "Close" }));
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  });
});

describe("the charts", () => {
  const WIDTH = 600;
  const HEIGHT = 240;

  // jsdom has no layout, so the charts would measure zero and draw nothing. Give every element
  // a chart-sized box so they draw and answer to the pointer.
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockReturnValue(WIDTH);
    vi.spyOn(HTMLElement.prototype, "clientHeight", "get").mockReturnValue(HEIGHT);
    vi.spyOn(HTMLElement.prototype, "offsetWidth", "get").mockReturnValue(WIDTH);
    vi.spyOn(HTMLElement.prototype, "offsetHeight", "get").mockReturnValue(HEIGHT);
    vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
      left: 0,
      top: 0,
      right: WIDTH,
      bottom: HEIGHT,
      width: WIDTH,
      height: HEIGHT,
      x: 0,
      y: 0,
      toJSON: () => ({}),
    });
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** Point at the chart's last month, the way a mouse would. */
  async function pointAtLastMonth(testId: string) {
    const chart = await screen.findByTestId(testId);
    // Recharts listens for the pointer on its own wrapper element, which has no role to find it by.
    const surface = await waitFor(() => {
      const found = chart.querySelector(".recharts-wrapper");
      expect(found).not.toBeNull();
      return found!;
    });
    fireEvent.mouseMove(surface, { clientX: WIDTH - 20, clientY: HEIGHT / 2 });
    return within(chart);
  }

  it("draws the charts with color tokens, so they follow the light or dark mode", async () => {
    openDashboard();
    const revenue = await screen.findByTestId("revenue-chart");
    const deals = await screen.findByTestId("deals-chart");
    await waitFor(() => expect(revenue.querySelector(".recharts-line-curve")).not.toBeNull());
    await waitFor(() => expect(deals.querySelector(".recharts-bar-rectangle path")).not.toBeNull());
    expect(revenue.querySelector(".recharts-line-curve")).toHaveAttribute("stroke", "var(--chart-line)");
    expect(revenue.querySelector(".recharts-cartesian-grid line")).toHaveAttribute("stroke", "var(--chart-grid)");
    expect(deals.querySelector(".recharts-bar-rectangle path")).toHaveAttribute("fill", "var(--chart-bar)");
  });

  it("shows a month's revenue when pointing at the revenue chart", async () => {
    openDashboard();
    const chart = await pointAtLastMonth("revenue-chart");
    const month = await chart.findByText("November 2026");
    expect(month.parentElement).toHaveTextContent("November 2026$110,000 won");
  });

  it("shows a month's deals won when pointing at the deals chart", async () => {
    openDashboard();
    const chart = await pointAtLastMonth("deals-chart");
    const month = await chart.findByText("November 2026");
    expect(month.parentElement).toHaveTextContent("November 20262 deals won");
  });

  it("says deal, not deals, for a month with one deal won", async () => {
    const monthly = dashboard.monthly.map((m) => ({ ...m, won_count: 1 }));
    openDashboard(withData({ monthly }));
    const chart = await pointAtLastMonth("deals-chart");
    const month = await chart.findByText("November 2026");
    expect(month.parentElement).toHaveTextContent("November 20261 deal won");
  });
});

describe("follow-ups", () => {
  it("lists overdue follow-ups first, then upcoming ones, with their due dates", async () => {
    openDashboard();
    await screen.findByRole("region", { name: /^Follow-ups/ });
    expect(followUps()).toHaveAccessibleName(/1 overdue, 1 coming up/);
    const items = within(followUps()).getAllByRole("listitem");
    expect(items).toHaveLength(2);
    expect(items[0]).toHaveTextContent("Walked through the proposal");
    expect(items[0]).toHaveTextContent("Overdue, Dec 1");
    expect(items[1]).toHaveTextContent("Sent pricing");
    expect(items[1]).toHaveTextContent("Due Jan 5");
  });

  it("names and links each follow-up's contact, organization and deal", async () => {
    openDashboard();
    await screen.findByRole("region", { name: /^Follow-ups/ });
    const first = within(within(followUps()).getAllByRole("listitem")[0]);
    expect(first.getByRole("link", { name: "Rachel Kim" })).toHaveAttribute("href", "/contacts/1");
    expect(first.getByRole("link", { name: "Acme Analytics" })).toHaveAttribute("href", "/organizations/1");
    expect(first.getByRole("link", { name: "Data platform migration" })).toHaveAttribute("href", "/deals/1");
  });

  it("marks a follow-up done when its box is ticked", async () => {
    const { user, api } = openDashboard({ "POST /activities/:id/done": activity({ id: 1, description: "Done" }) });
    const box = await screen.findByRole("checkbox", { name: "Mark done: Walked through the proposal" });
    await user.click(box);
    expect(box).toBeChecked();
    expect(await screen.findByText("Follow-up marked done.")).toBeInTheDocument();
    expect(api.sent("POST", "/activities/1/done")).toEqual([
      { method: "POST", path: "/activities/1/done", body: { done: true } },
    ]);
  });

  it("unticks the box and says why when marking done fails", async () => {
    const { user } = openDashboard({ "POST /activities/:id/done": apiError(404, "That activity no longer exists.") });
    const box = await screen.findByRole("checkbox", { name: "Mark done: Sent pricing" });
    await user.click(box);
    expect(await screen.findByText("That activity no longer exists.")).toBeInTheDocument();
    await waitFor(() => expect(box).not.toBeChecked());
    expect(box).toBeEnabled();
  });

  it("says when nothing is due", async () => {
    openDashboard(withData({ follow_ups: { overdue: [], upcoming: [] } }));
    expect(await screen.findByText("No follow-ups due in the next 14 days.")).toBeInTheDocument();
    expect(followUps()).toHaveAccessibleName(/0 overdue, 0 coming up/);
  });
});

describe("recent activity", () => {
  it("lists the newest activity first, each linking to its deal", async () => {
    openDashboard();
    await screen.findByRole("region", { name: "Recent activity" });
    const items = within(recentActivity()).getAllByRole("listitem");
    expect(items).toHaveLength(3);
    const newest = within(items[0]);
    expect(newest.getByRole("link", { name: "Moved from Proposal to Negotiation" })).toHaveAttribute(
      "href",
      "/deals/2",
    );
    expect(newest.getByText("Stage change")).toBeInTheDocument();
    expect(newest.getByText("Dec 14, 11:15")).toBeInTheDocument();
    expect(within(items[2]).getByText("Dec 10, 10:30")).toBeInTheDocument();
  });

  it("names and links each entry's contact, organization and deal (R51)", async () => {
    openDashboard();
    await screen.findByRole("region", { name: "Recent activity" });
    const sentPricing = within(within(recentActivity()).getAllByRole("listitem")[1]);
    expect(sentPricing.getByRole("link", { name: "Grace Liu" })).toHaveAttribute("href", "/contacts/3");
    expect(sentPricing.getByRole("link", { name: "Northwind Health" })).toHaveAttribute("href", "/organizations/2");
    expect(sentPricing.getByRole("link", { name: "Quality dashboards" })).toHaveAttribute("href", "/deals/2");
  });

  it("links an entry with no deal to its contact, and leaves an entry with neither unlinked", async () => {
    const recent = [
      activity({ id: 20, description: "Intro call", type: "call", contact_id: 2, contact_name: "Omar Haddad" }),
      activity({ id: 21, description: "Market notes" }),
    ];
    openDashboard(withData({ recent_activity: recent }));
    await screen.findByRole("region", { name: "Recent activity" });
    expect(within(recentActivity()).getByRole("link", { name: "Intro call" })).toHaveAttribute("href", "/contacts/2");
    expect(within(recentActivity()).getByText("Market notes")).toBeInTheDocument();
    expect(within(recentActivity()).queryByRole("link", { name: "Market notes" })).not.toBeInTheDocument();
  });

  it("names the deleted deal of a stage change", async () => {
    const orphan = activity({
      id: 30,
      type: "stage_change",
      description: "Moved from New to Qualified",
      deal_name: "Retired pilot",
      deal_deleted: true,
      organization_id: 1,
      organization_name: "Acme Analytics",
      occurred_at: "2026-12-16T09:05:00",
    });
    openDashboard(withData({ recent_activity: [orphan] }));
    await screen.findByRole("region", { name: "Recent activity" });
    const entry = within(recentActivity());
    expect(entry.getByText("Moved from New to Qualified (deleted deal: Retired pilot)")).toBeInTheDocument();
    expect(entry.getByText("deleted deal: Retired pilot")).toBeInTheDocument();
    expect(entry.getByRole("link", { name: "Acme Analytics" })).toHaveAttribute("href", "/organizations/1");
    expect(entry.getByText("Yesterday, 09:05")).toBeInTheDocument();
  });

  it("says when there is no activity yet", async () => {
    openDashboard(withData({ recent_activity: [] }));
    expect(await screen.findByText("No activity yet. Log one from a contact or deal.")).toBeInTheDocument();
  });
});
