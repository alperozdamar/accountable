import { describe, expect, it } from "vitest";
import type { Dashboard } from "../api/types";
import { funnelRows, moneyTicks, monthlySeries, tiles } from "./dashboardData";

const months = [
  "2026-01",
  "2026-02",
  "2026-03",
  "2026-04",
  "2026-05",
  "2026-06",
  "2026-07",
  "2026-08",
  "2026-09",
  "2026-10",
  "2026-11",
  "2026-12",
];

const data: Dashboard = {
  today: "2026-12-09",
  tiles: {
    open_pipeline: { value: 1807500, count: 22 },
    expected_revenue: 782425,
    won_this_month: { value: 57000, count: 1 },
    win_rate: { rate: 0.652, won: 15, lost: 8 },
  },
  monthly: months.map((month, i) => ({ month, won_value: (i + 1) * 10000, won_count: i % 3 })),
  funnel: [
    { stage: "new", label: "New", count: 37, value: 3_160_000 },
    { stage: "qualified", label: "Qualified", count: 31, value: 2_850_000 },
    { stage: "proposal", label: "Proposal", count: 25, value: 2_370_000 },
    { stage: "negotiation", label: "Negotiation", count: 20, value: 1_580_000 },
    { stage: "won", label: "Won", count: 15, value: 790_000 },
  ],
  open_by_stage: [],
  recent_activity: [],
  follow_ups: { overdue: [], upcoming: [] },
};

describe("dashboard chart data", () => {
  it("maps the 12 months to the line and bar series, in order, with labels", () => {
    const series = monthlySeries(data.monthly);
    expect(series).toHaveLength(12);
    expect(series[0]).toEqual({ month: "2026-01", label: "Jan", fullLabel: "January 2026", revenue: 10000, deals: 0 });
    expect(series[11]).toMatchObject({ label: "Dec", revenue: 120000, deals: 2 });
  });

  it("sizes funnel bars against the widest one, in the stage colors", () => {
    const rows = funnelRows(data.funnel);
    expect(rows.map((r) => r.stage)).toEqual(["new", "qualified", "proposal", "negotiation", "won"]);
    expect(rows[0].width).toBe(100);
    expect(rows[4].width).toBeCloseTo(25);
    expect(rows[4]).toMatchObject({ count: 15, value: 790_000, color: "var(--stage-won)" });
  });

  it("copes with an empty funnel", () => {
    expect(funnelRows(data.funnel.map((f) => ({ ...f, count: 0, value: 0 }))).every((r) => r.width === 0)).toBe(true);
  });

  it("writes the tiles' figures and labels", () => {
    expect(tiles(data).map((t) => [t.label, t.figure, t.sub])).toEqual([
      ["Open pipeline", "$1,807,500", "22 open deals"],
      ["Expected revenue", "$782,425", "Value times probability of close"],
      ["Won this month", "$57,000", "1 deal so far in December"],
      ["Win rate", "65%", "15 won, 8 lost in 12 months"],
    ]);
    const none = { ...data, tiles: { ...data.tiles, win_rate: { rate: null, won: 0, lost: 0 } } };
    expect(tiles(none)[3].figure).toBe("No deals closed");
  });

  it("picks round money ticks covering the top value", () => {
    expect(moneyTicks(236000)).toEqual([0, 100000, 200000, 300000]);
    expect(moneyTicks(150000)).toEqual([0, 50000, 100000, 150000]);
    expect(moneyTicks(0)).toEqual([0, 1000]);
  });
});
