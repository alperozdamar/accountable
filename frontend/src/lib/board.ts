// Moving a card in the board's cached data, so the board and its totals change the moment a
// card is dropped, before the server replies (R31). The server applies the same rules.
import type { Board, Card, Column } from "../api/types";
import { expectedRevenue, isLate } from "./deals";
import { CLOSED_STAGES, OPEN_STAGES, USUAL_PROBABILITY, type Stage } from "./stages";

function withTotals(column: Column, deals: Card[]): Column {
  return {
    ...column,
    deals,
    count: deals.length,
    total_value: deals.reduce((sum, d) => sum + d.value, 0),
    expected_revenue: deals.reduce((sum, d) => sum + d.expected_revenue, 0),
  };
}

export function boardTotals(columns: Column[]): Board["totals"] {
  const open = columns.filter((c) => OPEN_STAGES.includes(c.stage));
  return {
    open_count: open.reduce((s, c) => s + c.count, 0),
    open_value: open.reduce((s, c) => s + c.total_value, 0),
    expected_revenue: open.reduce((s, c) => s + c.expected_revenue, 0),
    late_count: open.reduce((s, c) => s + c.deals.filter((d) => d.late).length, 0),
  };
}

export function findCard(board: Board, dealId: number): { stage: Stage; index: number } | null {
  for (const column of board.columns) {
    const index = column.deals.findIndex((d) => d.id === dealId);
    if (index >= 0) return { stage: column.stage, index };
  }
  return null;
}

export interface MoveResult {
  board: Board;
  aboveId: number | null;
  belowId: number | null;
  changed: boolean;
}

/**
 * Move a card to `toIndex` in the `toStage` column (the index among the other cards there).
 * Returns the new board and the ids of the new neighbours, for POST /deals/{id}/move.
 */
export function moveCard(board: Board, dealId: number, toStage: Stage, toIndex: number, today: string): MoveResult {
  const from = findCard(board, dealId);
  if (!from) return { board, aboveId: null, belowId: null, changed: false };

  const card = board.columns.find((c) => c.stage === from.stage)!.deals[from.index];
  const target = board.columns.find((c) => c.stage === toStage)!;
  const others = target.deals.filter((d) => d.id !== dealId);
  const index = Math.max(0, Math.min(toIndex, others.length));

  if (from.stage === toStage && index === from.index) {
    return { board, aboveId: others[index - 1]?.id ?? null, belowId: others[index]?.id ?? null, changed: false };
  }

  let moved: Card = card;
  if (from.stage !== toStage) {
    const probability = USUAL_PROBABILITY[toStage];
    const closeDate = CLOSED_STAGES.includes(toStage) ? today : card.close_date;
    moved = {
      ...card,
      stage: toStage,
      probability,
      close_date: closeDate,
      expected_revenue: expectedRevenue(card.value, probability),
      late: isLate(toStage, closeDate, today),
    };
  }

  const targetDeals = [...others.slice(0, index), moved, ...others.slice(index)];
  const columns = board.columns.map((column) => {
    if (column.stage === toStage) return withTotals(column, targetDeals);
    if (column.stage === from.stage)
      return withTotals(
        column,
        column.deals.filter((d) => d.id !== dealId),
      );
    return column;
  });

  return {
    board: { ...board, columns, totals: boardTotals(columns) },
    aboveId: targetDeals[index - 1]?.id ?? null,
    belowId: targetDeals[index + 1]?.id ?? null,
    changed: true,
  };
}
