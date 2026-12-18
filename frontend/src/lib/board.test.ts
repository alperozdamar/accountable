import { describe, expect, it } from "vitest";
import type { Board, Card, Column } from "../api/types";
import { boardTotals, moveCard } from "./board";
import { STAGES, STAGE_LABELS, USUAL_PROBABILITY, type Stage } from "./stages";

const TODAY = "2026-12-09";

function card(
  id: number,
  stage: Stage,
  value: number,
  close = "2027-01-15",
  probability = USUAL_PROBABILITY[stage],
): Card {
  return {
    id,
    name: `Deal ${id}`,
    organization_id: null,
    organization_name: null,
    contact_id: null,
    contact_name: null,
    stage,
    value,
    probability,
    expected_revenue: (value * probability) / 100,
    close_date: close,
    late: close < TODAY && !["won", "lost"].includes(stage),
    position: id * 1000,
  };
}

function makeBoard(cards: Card[]): Board {
  const columns: Column[] = STAGES.map((stage) => {
    const deals = cards.filter((c) => c.stage === stage);
    return {
      stage,
      label: STAGE_LABELS[stage],
      usual_probability: USUAL_PROBABILITY[stage],
      count: deals.length,
      total_value: deals.reduce((s, d) => s + d.value, 0),
      expected_revenue: deals.reduce((s, d) => s + d.expected_revenue, 0),
      older_count: 0,
      deals,
    };
  });
  return { columns, totals: boardTotals(columns), closed_window_days: 90 };
}

const col = (b: Board, stage: Stage) => b.columns.find((c) => c.stage === stage)!;

describe("moveCard", () => {
  const board = makeBoard([
    card(1, "new", 10000),
    card(2, "new", 20000, "2026-11-01"), // late
    card(3, "proposal", 40000),
    card(4, "proposal", 5000),
  ]);

  it("starts with the right totals", () => {
    expect(board.totals).toEqual({ open_count: 4, open_value: 75000, expected_revenue: 25500, late_count: 1 });
  });

  it("moving to another column updates both columns, the board and the order", () => {
    const { board: next, aboveId, belowId, changed } = moveCard(board, 1, "proposal", 1, TODAY);
    expect(changed).toBe(true);
    expect(col(next, "new").deals.map((d) => d.id)).toEqual([2]);
    expect(col(next, "new")).toMatchObject({ count: 1, total_value: 20000, expected_revenue: 2000 });
    expect(col(next, "proposal").deals.map((d) => d.id)).toEqual([3, 1, 4]);
    expect(col(next, "proposal")).toMatchObject({ count: 3, total_value: 55000, expected_revenue: 27500 });
    const moved = col(next, "proposal").deals[1];
    expect(moved.probability).toBe(50);
    expect(moved.expected_revenue).toBe(5000);
    expect(next.totals).toEqual({ open_count: 4, open_value: 75000, expected_revenue: 29500, late_count: 1 });
    expect([aboveId, belowId]).toEqual([3, 4]);
    // The original board is left as it was, for rolling back.
    expect(col(board, "new").count).toBe(2);
  });

  it("moving to Won takes the card out of the open totals and sets today's date", () => {
    const { board: next } = moveCard(board, 2, "won", 0, TODAY);
    const won = col(next, "won").deals[0];
    expect(won.close_date).toBe(TODAY);
    expect(won.probability).toBe(100);
    expect(won.late).toBe(false);
    expect(next.totals).toEqual({ open_count: 3, open_value: 55000, expected_revenue: 23500, late_count: 0 });
    expect(col(next, "won")).toMatchObject({ count: 1, total_value: 20000, expected_revenue: 20000 });
  });

  it("moving into an empty column", () => {
    const { board: next, aboveId, belowId } = moveCard(board, 3, "negotiation", 0, TODAY);
    expect(col(next, "negotiation").deals.map((d) => d.id)).toEqual([3]);
    expect([aboveId, belowId]).toEqual([null, null]);
    expect(col(next, "negotiation").expected_revenue).toBe(30000);
  });

  it("moving within a column keeps the totals and changes the order", () => {
    const { board: next, aboveId, belowId } = moveCard(board, 3, "proposal", 1, TODAY);
    expect(col(next, "proposal").deals.map((d) => d.id)).toEqual([4, 3]);
    expect(col(next, "proposal").total_value).toBe(45000);
    expect(col(next, "proposal").expected_revenue).toBe(col(board, "proposal").expected_revenue);
    expect(next.totals).toEqual(board.totals);
    expect([aboveId, belowId]).toEqual([4, null]);
  });

  it("keeps a hand-set probability when the card stays in its column", () => {
    const b = makeBoard([card(7, "proposal", 10000, "2027-01-01", 65), card(8, "proposal", 1000)]);
    const { board: next } = moveCard(b, 7, "proposal", 1, TODAY);
    expect(col(next, "proposal").deals[1].probability).toBe(65);
  });

  it("dropping where it already was changes nothing", () => {
    const result = moveCard(board, 4, "proposal", 1, TODAY);
    expect(result.changed).toBe(false);
    expect(result.board).toBe(board);
  });
});
