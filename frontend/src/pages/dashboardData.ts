// Mapping the API's dashboard figures to what the charts and tiles show. Kept apart from the
// page so it can be unit-tested (charts draw nothing in jsdom).
import type { Dashboard } from "../api/types";
import { monthLabel, money, percent, plural } from "../lib/format";
import { stageColors, type Stage } from "../lib/stages";

export interface MonthPoint {
  month: string;
  label: string;
  fullLabel: string;
  revenue: number;
  deals: number;
}

export function monthlySeries(monthly: Dashboard["monthly"]): MonthPoint[] {
  return monthly.map((m) => ({
    month: m.month,
    label: monthLabel(m.month),
    fullLabel: monthLabel(m.month, true),
    revenue: m.won_value,
    deals: m.won_count,
  }));
}

export interface FunnelRow {
  stage: Stage;
  label: string;
  count: number;
  value: number;
  /** Bar width as a share of the widest bar, 0 to 100. */
  width: number;
  color: string;
}

export function funnelRows(funnel: Dashboard["funnel"]): FunnelRow[] {
  const max = Math.max(0, ...funnel.map((f) => f.value));
  return funnel.map((f) => ({
    stage: f.stage,
    label: f.label,
    count: f.count,
    value: f.value,
    width: max > 0 ? (f.value / max) * 100 : 0,
    color: stageColors(f.stage).fill,
  }));
}

export interface Tile {
  key: string;
  label: string;
  figure: string;
  sub: string;
}

export function tiles(data: Dashboard): Tile[] {
  const t = data.tiles;
  const month = monthLabel(data.today.slice(0, 7), true).split(" ")[0];
  const rate = t.win_rate.rate;
  return [
    {
      key: "open",
      label: "Open pipeline",
      figure: money(t.open_pipeline.value),
      sub: plural(t.open_pipeline.count, "open deal"),
    },
    {
      key: "expected",
      label: "Expected revenue",
      figure: money(t.expected_revenue),
      sub: "Value times probability of close",
    },
    {
      key: "won",
      label: "Won this month",
      figure: money(t.won_this_month.value),
      sub: `${plural(t.won_this_month.count, "deal")} so far in ${month}`,
    },
    {
      key: "rate",
      label: "Win rate",
      figure: rate === null ? "No deals closed" : percent(rate),
      sub: `${t.win_rate.won} won, ${t.win_rate.lost} lost in 12 months`,
    },
  ];
}

/** Nice round ticks for a money axis: 0 to a little above the top value, in 4 or 5 steps. */
export function moneyTicks(max: number): number[] {
  if (max <= 0) return [0, 1000];
  const rough = max / 4;
  const magnitude = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * magnitude).find((s) => s >= rough) ?? 10 * magnitude;
  const ticks: number[] = [];
  for (let v = 0; v <= max + step * 0.001 || ticks.length < 2; v += step) ticks.push(v);
  if (ticks[ticks.length - 1] < max) ticks.push(ticks[ticks.length - 1] + step);
  return ticks;
}
