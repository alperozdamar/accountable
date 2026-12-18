"""Every dashboard figure, worked out from the database on each request (R38 to R45)."""

from __future__ import annotations

from datetime import date, timedelta

from sqlalchemy import Connection, select

from . import config
from .db import activities, deals
from .queries import activity_rows
from .rules import OPEN_STAGES, STAGE_LABELS, USUAL_PROBABILITY, expected_revenue

FOLLOW_UP_DAYS = 14
RECENT_COUNT = 10
FUNNEL_STAGES = OPEN_STAGES + ["won"]


def months_ending(today: date, count: int = 12) -> list[tuple[int, int]]:
    """The last `count` months as (year, month), oldest first, ending with today's month."""
    result = []
    year, month = today.year, today.month
    for _ in range(count):
        result.append((year, month))
        month -= 1
        if month == 0:
            month, year = 12, year - 1
    return list(reversed(result))


def build(conn: Connection) -> dict:
    today = config.today()
    months = months_ending(today)
    window_start = date(months[0][0], months[0][1], 1)

    all_deals = [dict(r) for r in conn.execute(select(deals)).mappings()]
    open_deals = [d for d in all_deals if d["stage"] in OPEN_STAGES]
    in_window = [d for d in all_deals if d["stage"] in ("won", "lost") and window_start <= d["close_date"] <= today]
    won = [d for d in in_window if d["stage"] == "won"]
    lost = [d for d in in_window if d["stage"] == "lost"]
    won_this_month = [d for d in won if (d["close_date"].year, d["close_date"].month) == (today.year, today.month)]

    tiles = {
        "open_pipeline": {"value": sum(d["value"] for d in open_deals), "count": len(open_deals)},
        "expected_revenue": sum(expected_revenue(d["value"], d["probability"]) for d in open_deals),
        "won_this_month": {"value": sum(d["value"] for d in won_this_month), "count": len(won_this_month)},
        "win_rate": {
            "rate": len(won) / (len(won) + len(lost)) if (won or lost) else None,
            "won": len(won),
            "lost": len(lost),
        },
    }

    monthly = []
    for year, month in months:
        in_month = [d for d in won if (d["close_date"].year, d["close_date"].month) == (year, month)]
        monthly.append(
            {
                "month": f"{year:04d}-{month:02d}",
                "won_value": sum(d["value"] for d in in_month),
                "won_count": len(in_month),
            }
        )

    # Concern 5: a deal counts at its stage and every open stage before it; Lost is left out.
    rank = {stage: i for i, stage in enumerate(FUNNEL_STAGES)}
    reaching = [d for d in all_deals if d["stage"] in rank]
    funnel = []
    for stage in FUNNEL_STAGES:
        reached = [d for d in reaching if rank[d["stage"]] >= rank[stage]]
        funnel.append(
            {
                "stage": stage,
                "label": STAGE_LABELS[stage],
                "count": len(reached),
                "value": sum(d["value"] for d in reached),
            }
        )

    open_by_stage = []
    for stage in OPEN_STAGES:
        in_stage = [d for d in open_deals if d["stage"] == stage]
        open_by_stage.append(
            {
                "stage": stage,
                "label": STAGE_LABELS[stage],
                "usual_probability": USUAL_PROBABILITY[stage],
                "count": len(in_stage),
                "value": sum(d["value"] for d in in_stage),
                "expected_revenue": sum(expected_revenue(d["value"], d["probability"]) for d in in_stage),
            }
        )

    pending = (activities.c.follow_up_date.is_not(None), activities.c.follow_up_done.is_(False))
    overdue = activity_rows(
        conn,
        *pending,
        activities.c.follow_up_date < today,
        order_by=[activities.c.follow_up_date, activities.c.occurred_at, activities.c.id],
    )
    upcoming = activity_rows(
        conn,
        *pending,
        activities.c.follow_up_date >= today,
        activities.c.follow_up_date <= today + timedelta(days=FOLLOW_UP_DAYS),
        order_by=[activities.c.follow_up_date, activities.c.occurred_at, activities.c.id],
    )

    return {
        "today": today,
        "tiles": tiles,
        "monthly": monthly,
        "funnel": funnel,
        "open_by_stage": open_by_stage,
        "recent_activity": activity_rows(conn, limit=RECENT_COUNT),
        "follow_ups": {"overdue": overdue, "upcoming": upcoming},
    }
