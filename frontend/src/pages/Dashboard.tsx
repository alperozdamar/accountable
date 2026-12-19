// The landing page (R38 to R45): tiles, revenue and deals won by month, the funnel, open
// pipeline by stage, follow-ups and recent activity. Laid out like mockup A.
import { Plus } from "lucide-react";
import { useState } from "react";
import { Link } from "react-router";
import {
  Area,
  Bar,
  BarChart,
  CartesianGrid,
  ComposedChart,
  Line,
  Tooltip,
  XAxis,
  YAxis,
  type TooltipContentProps,
} from "recharts";
import { useDashboard, useMarkDone } from "../api/hooks";
import type { Activity } from "../api/types";
import { EmptyState } from "../components/EmptyState";
import { PageHeader } from "../components/PageHeader";
import { ActivityLinks, FollowUpBadge, TypeIcon } from "../components/Timeline";
import { useToast } from "../components/Toast";
import { DealFormPanel } from "../forms/DealForm";
import { dateLong, money, moneyShort, parseDay, plural, when } from "../lib/format";
import { stageColors } from "../lib/stages";
import { funnelRows, monthlySeries, moneyTicks, tiles, type MonthPoint } from "./dashboardData";

const AXIS = { fontSize: 11, fill: "var(--chart-axis)", fontFamily: "JetBrains Mono, monospace" };

function MoneyTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as MonthPoint;
  return (
    <div className="chart-tooltip">
      <div>{point.fullLabel}</div>
      <b>{money(point.revenue)}</b> won
    </div>
  );
}

function CountTooltip({ active, payload }: TooltipContentProps) {
  if (!active || !payload?.length) return null;
  const point = payload[0].payload as MonthPoint;
  return (
    <div className="chart-tooltip">
      <div>{point.fullLabel}</div>
      <b>{point.deals}</b> {point.deals === 1 ? "deal" : "deals"} won
    </div>
  );
}

function activityTitle(a: Activity): string {
  if (a.type === "stage_change" && a.deal_deleted && a.deal_name) {
    return `${a.description} (deleted deal: ${a.deal_name})`;
  }
  return a.description;
}

function FollowUp({ activity, onDone }: { activity: Activity; onDone: () => Promise<unknown> }) {
  // Ticks at once; the item leaves the list when the dashboard reloads, or unticks on failure.
  const [checked, setChecked] = useState(false);
  return (
    <li>
      <input
        type="checkbox"
        checked={checked}
        disabled={checked}
        onChange={() => {
          setChecked(true);
          onDone().catch(() => setChecked(false));
        }}
        aria-label={`Mark done: ${activity.description.slice(0, 60)}`}
      />
      <div>
        <div className="t">{activity.description}</div>
        <div className="m">
          <ActivityLinks activity={activity} showOrganization />
        </div>
      </div>
      <FollowUpBadge activity={activity} />
    </li>
  );
}

export function Dashboard() {
  const { data, error } = useDashboard();
  const markDone = useMarkDone();
  const notify = useToast();
  const [adding, setAdding] = useState(false);

  const header = (
    <PageHeader title="Dashboard" sub={dateLong(data ? parseDay(data.today) : new Date())}>
      <button type="button" className="btn btn-primary" onClick={() => setAdding(true)}>
        <Plus aria-hidden="true" />
        Add deal
      </button>
    </PageHeader>
  );

  if (!data) {
    return (
      <>
        {header}
        {error ? <p className="form-error">{error.message}</p> : <p className="loading">Loading the dashboard</p>}
      </>
    );
  }

  const series = monthlySeries(data.monthly);
  const revenueTicks = moneyTicks(Math.max(...series.map((p) => p.revenue)));
  const dealTicksMax = Math.max(1, ...series.map((p) => p.deals));
  const funnel = funnelRows(data.funnel);
  const { overdue, upcoming } = data.follow_ups;

  const done = (a: Activity) =>
    markDone.mutateAsync({ id: a.id, done: true }).then(
      () => notify("Follow-up marked done."),
      (e: Error) => {
        notify(e.message, "error");
        throw e;
      },
    );

  return (
    <>
      {header}

      <div className="grid tiles">
        {tiles(data).map((t) => (
          <section className="panel tile" key={t.key} aria-label={t.label} data-testid={`tile-${t.key}`}>
            <div className="tile-label">{t.label}</div>
            <div className="big">{t.figure}</div>
            <div className="tile-sub">{t.sub}</div>
          </section>
        ))}
      </div>

      <div className="grid two">
        <section className="panel" aria-labelledby="revenue-heading">
          <h2 id="revenue-heading">
            Revenue won <small>by month, last 12 months</small>
          </h2>
          <div className="chart" data-testid="revenue-chart">
            <ComposedChart
              responsive
              style={{ width: "100%", height: "100%" }}
              data={series}
              margin={{ top: 8, right: 12, bottom: 0, left: 0 }}
            >
              <defs>
                <linearGradient id="revenue-fill" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="var(--chart-area)" stopOpacity={0.28} />
                  <stop offset="100%" stopColor="var(--chart-area)" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
              <YAxis
                ticks={revenueTicks}
                domain={[0, revenueTicks[revenueTicks.length - 1]]}
                tickFormatter={(v: number) => moneyShort(v)}
                tick={AXIS}
                tickLine={false}
                axisLine={false}
                width={56}
              />
              <Tooltip content={MoneyTooltip} cursor={{ stroke: "var(--chart-cursor)" }} />
              <Area
                type="linear"
                dataKey="revenue"
                stroke="none"
                fill="url(#revenue-fill)"
                isAnimationActive={false}
                tooltipType="none"
              />
              <Line
                type="linear"
                dataKey="revenue"
                stroke="var(--chart-line)"
                strokeWidth={2.2}
                dot={{ r: 3, fill: "var(--chart-dot)", strokeWidth: 1.6 }}
                activeDot={{ r: 5, fill: "var(--chart-area)" }}
                isAnimationActive={false}
              />
            </ComposedChart>
          </div>
        </section>
        <section className="panel" aria-labelledby="deals-heading">
          <h2 id="deals-heading">
            Deals won <small>by month</small>
          </h2>
          <div className="chart" data-testid="deals-chart">
            <BarChart
              responsive
              style={{ width: "100%", height: "100%" }}
              data={series}
              margin={{ top: 8, right: 8, bottom: 0, left: -18 }}
            >
              <CartesianGrid vertical={false} stroke="var(--chart-grid)" />
              <XAxis dataKey="label" tick={AXIS} tickLine={false} axisLine={false} />
              <YAxis allowDecimals={false} domain={[0, dealTicksMax]} tick={AXIS} tickLine={false} axisLine={false} />
              <Tooltip content={CountTooltip} cursor={{ fill: "var(--chart-cursor-fill)" }} />
              <Bar
                dataKey="deals"
                fill="var(--chart-bar)"
                radius={[3, 3, 0, 0]}
                maxBarSize={28}
                isAnimationActive={false}
              />
            </BarChart>
          </div>
        </section>
      </div>

      <div className="grid two">
        <section className="panel" aria-labelledby="funnel-heading">
          <h2 id="funnel-heading">
            Sales funnel <small>deals reaching each stage</small>
          </h2>
          <div className="funnel" data-testid="funnel">
            {funnel.map((row) => (
              <div className="frow" key={row.stage}>
                <span>{row.label}</span>
                <div className="track" aria-hidden="true">
                  <div className="bar" style={{ width: `${row.width}%`, background: row.color }} />
                </div>
                <span className="v">
                  {moneyShort(row.value)} <span>{plural(row.count, "deal")}</span>
                </span>
              </div>
            ))}
          </div>
        </section>
        <section className="panel" aria-labelledby="bystage-heading">
          <h2 id="bystage-heading">Open pipeline by stage</h2>
          <div className="bystage">
            {data.open_by_stage.map((s) => (
              <div className="bs" key={s.stage}>
                <div className="nm">
                  <span className="dot" style={{ background: stageColors(s.stage).fill }} aria-hidden="true" />
                  {s.label}
                  <span className="c" aria-label={plural(s.count, "deal")}>
                    {s.count}
                  </span>
                </div>
                <div className="val">{money(s.value)}</div>
                <div className="exp">
                  Expected <span className="num">{money(s.expected_revenue)}</span> at {s.usual_probability}%
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      <div className="grid two even">
        <section className="panel" aria-labelledby="followups-heading">
          <h2 id="followups-heading">
            Follow-ups{" "}
            <small>
              {overdue.length} overdue, {upcoming.length} coming up
            </small>
          </h2>
          {overdue.length + upcoming.length === 0 ? (
            <EmptyState small message="No follow-ups due in the next 14 days." />
          ) : (
            <ul className="list" data-testid="follow-ups">
              {[...overdue, ...upcoming].map((a) => (
                <FollowUp key={a.id} activity={a} onDone={() => done(a)} />
              ))}
            </ul>
          )}
        </section>
        <section className="panel" aria-labelledby="recent-heading">
          <h2 id="recent-heading">Recent activity</h2>
          {data.recent_activity.length === 0 ? (
            <EmptyState small message="No activity yet. Log one from a contact or deal." />
          ) : (
            <ul className="list" data-testid="recent-activity">
              {data.recent_activity.map((a) => (
                <li key={a.id}>
                  <TypeIcon type={a.type} />
                  <div>
                    <div className="t">
                      {a.deal_id ? (
                        <Link to={`/deals/${a.deal_id}`} style={{ textDecoration: "none" }}>
                          {activityTitle(a)}
                        </Link>
                      ) : a.contact_id ? (
                        <Link to={`/contacts/${a.contact_id}`} style={{ textDecoration: "none" }}>
                          {activityTitle(a)}
                        </Link>
                      ) : (
                        activityTitle(a)
                      )}
                    </div>
                    <div className="m">
                      <ActivityLinks activity={a} showOrganization />
                    </div>
                  </div>
                  <span className="when">{when(a.occurred_at)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <DealFormPanel open={adding} onClose={() => setAdding(false)} />
    </>
  );
}
