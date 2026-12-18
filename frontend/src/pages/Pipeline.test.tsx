import { screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { apiError, mockApi, type Routes } from "../test/api";
import { boardFor, deal, deals, sampleRoutes } from "../test/fixtures";
import { renderAt } from "../test/render";

const COLUMN_WIDTH = 300;
const CARD_HEIGHT = 100;
const STAGE_ORDER = ["new", "qualified", "proposal", "negotiation", "won", "lost"];

function rect(left: number, top: number, width: number, height: number): DOMRect {
  return {
    left,
    top,
    width,
    height,
    right: left + width,
    bottom: top + height,
    x: left,
    y: top,
    toJSON: () => ({}),
  } as DOMRect;
}

/**
 * jsdom has no layout, so dnd-kit's keyboard moves would go nowhere. Lay the board out as
 * side-by-side columns with cards stacked from the top, enough for the sensor to find targets.
 */
function layOutBoard() {
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const column = this.closest("[data-stage]");
    if (!column) {
      // The lifted copy of a card, drawn outside the columns, starts where the card it copies is.
      const pickedUp = document.querySelector('[aria-pressed="true"]');
      return pickedUp && pickedUp !== this ? pickedUp.getBoundingClientRect() : rect(0, 0, 0, 0);
    }
    const left = STAGE_ORDER.indexOf(column.getAttribute("data-stage")!) * COLUMN_WIDTH;
    if (!this.hasAttribute("data-deal-id")) return rect(left, 100, COLUMN_WIDTH - 20, 2 * CARD_HEIGHT);
    const cards = [...column.querySelectorAll("[data-deal-id]")];
    return rect(left + 10, 100 + cards.indexOf(this) * CARD_HEIGHT, COLUMN_WIDTH - 40, CARD_HEIGHT - 20);
  });
}

function openPipeline(routes: Routes = {}) {
  const api = mockApi({ ...sampleRoutes(), ...routes });
  const session = renderAt("/pipeline");
  return { api, ...session };
}

const column = (label: string) => screen.getByRole("region", { name: `${label} column` });
const boardTotals = () => screen.getByLabelText("Board totals");
const addDeal = (stage: string) => screen.getByRole("button", { name: new RegExp(`^Add deal\\s*in ${stage}$`) });
const card = (name: string) => screen.getByRole("button", { name: new RegExp(`^${name},`) });

/** A promise the test settles by hand, to hold the server's reply while checking the board. */
function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((r) => {
    resolve = r;
  });
  return { promise, resolve };
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("the pipeline board", () => {
  it("shows a loading message until the board arrives", async () => {
    const reply = deferred<unknown>();
    openPipeline({ "GET /pipeline": () => reply.promise });
    expect(screen.getByText("Loading the board")).toBeInTheDocument();
    reply.resolve(boardFor(deals));
    expect(await screen.findByRole("region", { name: "New column" })).toBeInTheDocument();
  });

  it("shows the error when the board can't be loaded", async () => {
    openPipeline({ "GET /pipeline": apiError(500, "The database is unavailable.") });
    expect(await screen.findByText("The database is unavailable.")).toBeInTheDocument();
  });

  it("has one column per stage, in order", async () => {
    openPipeline();
    await screen.findByRole("region", { name: "New column" });
    const names = screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent);
    expect(names).toEqual(["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]);
  });

  it("shows each column's count, total value and expected revenue", async () => {
    openPipeline();
    await screen.findByRole("region", { name: "Negotiation column" });
    expect(within(column("Negotiation")).getByLabelText("1 deals")).toBeInTheDocument();
    expect(screen.getByTestId("total-negotiation")).toHaveTextContent("$120,000");
    expect(screen.getByTestId("expected-negotiation")).toHaveTextContent("$90,000");
    expect(screen.getByTestId("total-new")).toHaveTextContent("$0");
    expect(within(column("Won")).getByText("Last 90 days")).toBeInTheDocument();
  });

  it("shows the board's open value, expected revenue and late count", async () => {
    openPipeline();
    await screen.findByLabelText("Board totals");
    expect(within(boardTotals()).getByText("$168,500")).toBeInTheDocument();
    expect(within(boardTotals()).getByText("$114,250")).toBeInTheDocument();
    expect(within(boardTotals()).getByText("1")).toBeInTheDocument();
  });

  it("marks a late card and shows each card's figures", async () => {
    openPipeline();
    await screen.findByRole("region", { name: "Negotiation column" });
    const late = card("Quality dashboards");
    expect(late).toHaveAccessibleName(/late, was due Nov 20/);
    expect(within(late).getByText("Late, Nov 20")).toBeInTheDocument();
    expect(within(late).getByText("Northwind Health")).toBeInTheDocument();
    expect(within(late).getByText("75%")).toBeInTheDocument();
    const onTime = card("Data platform migration");
    expect(onTime).toHaveAccessibleName(/closes Mar 1/);
    expect(within(card("200-seat Analytics renewal")).getByText("Closed")).toBeInTheDocument();
  });

  it("says when a card has no organization", async () => {
    openPipeline({ "GET /pipeline": boardFor([deal({ id: 9, name: "Solo deal" })]) });
    await screen.findByRole("region", { name: "New column" });
    expect(within(card("Solo deal")).getByText("No organization")).toBeInTheDocument();
  });

  it("shows empty columns, and links to older closed deals in Deals", async () => {
    openPipeline();
    await screen.findByRole("region", { name: "Won column" });
    expect(within(column("New")).getByText("No deals")).toBeInTheDocument();
    expect(within(column("Lost")).getByText("No deals in the last 90 days")).toBeInTheDocument();
    expect(within(column("Won")).getByText(/10 older/)).toBeInTheDocument();
    expect(within(column("Won")).getByRole("link", { name: "See in Deals" })).toHaveAttribute(
      "href",
      "/deals?stage=won",
    );
    expect(within(column("Lost")).queryByRole("link", { name: "See in Deals" })).not.toBeInTheDocument();
  });

  it("offers Add deal on open columns only", async () => {
    openPipeline();
    await screen.findByRole("region", { name: "Won column" });
    expect(addDeal("Qualified")).toBeInTheDocument();
    expect(within(column("Won")).queryByRole("button", { name: /Add deal/ })).not.toBeInTheDocument();
  });

  it("opens the deal form with the column's stage chosen", async () => {
    const { user } = openPipeline();
    await screen.findByRole("region", { name: "Negotiation column" });
    await user.click(addDeal("Negotiation"));
    const dialog = await screen.findByRole("dialog", { name: "Add deal" });
    expect(await within(dialog).findByLabelText("Stage")).toHaveValue("negotiation");
    expect(within(dialog).getByLabelText("Probability of close (%)")).toHaveValue(75);
  });

  it("closes the deal form on Cancel", async () => {
    const { user } = openPipeline();
    await screen.findByRole("region", { name: "New column" });
    await user.click(addDeal("New"));
    const dialog = await screen.findByRole("dialog", { name: "Add deal" });
    await user.click(await within(dialog).findByRole("button", { name: "Cancel" }));
    await waitFor(() => expect(screen.queryByRole("dialog", { name: "Add deal" })).not.toBeInTheDocument());
  });

  it("opens a deal when its card is clicked", async () => {
    const { user, router } = openPipeline();
    await screen.findByRole("region", { name: "Proposal column" });
    await user.click(card("Data platform migration"));
    expect(router.state.location.pathname).toBe("/deals/1");
  });

  it("opens a deal when Enter is pressed on its card", async () => {
    const { user, router } = openPipeline();
    await screen.findByRole("region", { name: "Proposal column" });
    card("Quality dashboards").focus();
    await user.keyboard("{Enter}");
    expect(router.state.location.pathname).toBe("/deals/2");
  });
});

describe("moving cards from the keyboard", () => {
  beforeEach(() => {
    layOutBoard();
  });

  it("moves a card to the next column and updates the totals before the server replies", async () => {
    const reply = deferred<unknown>();
    const { user, api } = openPipeline({ "POST /deals/:id/move": () => reply.promise });
    await screen.findByRole("region", { name: "Negotiation column" });
    card("Quality dashboards").focus();
    await user.keyboard("[Space]");
    await user.keyboard("[ArrowRight]");
    await user.keyboard("[Space]");

    await waitFor(() => expect(api.sent("POST", "/deals/2/move")).toHaveLength(1));
    expect(api.sent("POST", "/deals/2/move")[0].body).toEqual({ stage: "won", above_id: null, below_id: 3 });
    expect(within(boardTotals()).getByText("$48,500")).toBeInTheDocument();
    expect(within(boardTotals()).getByText("$24,250")).toBeInTheDocument();
    expect(within(boardTotals()).getByText("0")).toBeInTheDocument();
    expect(within(column("Won")).getByLabelText("2 deals")).toBeInTheDocument();
    expect(within(column("Negotiation")).getByLabelText("0 deals")).toBeInTheDocument();
    reply.resolve(deal({ ...deals[1], stage: "won" }));
  });

  it("moves a card to the previous column", async () => {
    const { user, api } = openPipeline({ "POST /deals/:id/move": (_: unknown, p: Record<string, string>) => p });
    await screen.findByRole("region", { name: "Proposal column" });
    card("Data platform migration").focus();
    await user.keyboard("[Space]");
    await user.keyboard("[ArrowLeft]");
    await user.keyboard("[Space]");
    await waitFor(() => expect(api.sent("POST", "/deals/1/move")).toHaveLength(1));
    expect(api.sent("POST", "/deals/1/move")[0].body).toEqual({ stage: "qualified", above_id: null, below_id: null });
  });

  it("reorders cards within a column", async () => {
    const twoNew = [deal({ id: 7, name: "First idea" }), deal({ id: 8, name: "Second idea" })];
    const { user, api } = openPipeline({
      "GET /pipeline": boardFor(twoNew),
      "POST /deals/:id/move": (_: unknown, p: Record<string, string>) => p,
    });
    await screen.findByRole("region", { name: "New column" });
    card("First idea").focus();
    await user.keyboard("[Space]");
    await user.keyboard("[ArrowDown]");
    await user.keyboard("[Space]");
    await waitFor(() => expect(api.sent("POST", "/deals/7/move")).toHaveLength(1));
    expect(api.sent("POST", "/deals/7/move")[0].body).toEqual({ stage: "new", above_id: 8, below_id: null });
  });

  it("sends nothing when a card is dropped where it was", async () => {
    const { user, api } = openPipeline();
    await screen.findByRole("region", { name: "Proposal column" });
    card("Data platform migration").focus();
    await user.keyboard("[Space]");
    await user.keyboard("[Space]");
    await waitFor(() => expect(screen.getByText(/Dropped Data platform migration/)).toBeInTheDocument());
    expect(api.sent("POST", "/deals")).toHaveLength(0);
  });

  it("places a card below the card it lands on in another column", async () => {
    const list = [
      deal({ id: 7, name: "First idea" }),
      deal({ id: 8, name: "Second idea" }),
      deal({ id: 9, name: "Qualified lead", stage: "qualified" }),
    ];
    const { user, api } = openPipeline({
      "GET /pipeline": boardFor(list),
      "POST /deals/:id/move": (_: unknown, p: Record<string, string>) => p,
    });
    await screen.findByRole("region", { name: "New column" });
    card("Second idea").focus();
    await user.keyboard("[Space]");
    await user.keyboard("[ArrowRight]");
    await user.keyboard("[Space]");
    await waitFor(() => expect(api.sent("POST", "/deals/8/move")).toHaveLength(1));
    expect(api.sent("POST", "/deals/8/move")[0].body).toEqual({ stage: "qualified", above_id: 9, below_id: null });
  });

  it("goes nowhere when moved left from the first column", async () => {
    const { user, api } = openPipeline({ "GET /pipeline": boardFor([deal({ id: 7, name: "First idea" })]) });
    await screen.findByRole("region", { name: "New column" });
    card("First idea").focus();
    await user.keyboard("[Space]");
    await user.keyboard("[ArrowLeft]");
    await user.keyboard("[Space]");
    await waitFor(() => expect(screen.getByText(/Dropped First idea in New/)).toBeInTheDocument());
    expect(api.sent("POST", "/deals")).toHaveLength(0);
  });

  it("puts the card back when the move is cancelled with Escape", async () => {
    const { user, api } = openPipeline();
    await screen.findByRole("region", { name: "Proposal column" });
    card("Data platform migration").focus();
    await user.keyboard("[Space]");
    await user.keyboard("[ArrowRight]");
    await user.keyboard("[Escape]");
    await waitFor(() => expect(within(column("Proposal")).getByLabelText("1 deals")).toBeInTheDocument());
    expect(within(column("Negotiation")).getByLabelText("1 deals")).toBeInTheDocument();
    expect(api.sent("POST", "/deals")).toHaveLength(0);
  });

  it.each([
    [409, "Reopen the deal before moving it."],
    [422, "That stage doesn't exist."],
  ])("puts the card back and says why when the server answers %i", async (status, detail) => {
    const { user } = openPipeline({ "POST /deals/:id/move": apiError(status, detail) });
    await screen.findByRole("region", { name: "Negotiation column" });
    card("Quality dashboards").focus();
    await user.keyboard("[Space]");
    await user.keyboard("[ArrowRight]");
    await user.keyboard("[Space]");
    expect(await screen.findByText(`The card went back: ${detail}`)).toBeInTheDocument();
    expect(within(column("Negotiation")).getByLabelText("1 deals")).toBeInTheDocument();
    expect(within(boardTotals()).getByText("$168,500")).toBeInTheDocument();
  });
});
