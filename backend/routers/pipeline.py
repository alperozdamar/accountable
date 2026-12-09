"""The pipeline board (R28, R31, concern 4)."""

from datetime import timedelta

from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from .. import config
from ..db import get_conn
from ..queries import deal_rows
from ..rules import CLOSED_STAGES, CLOSED_WINDOW_DAYS, OPEN_STAGES, STAGE_LABELS, STAGES, USUAL_PROBABILITY

router = APIRouter(tags=["pipeline"])

CARD_FIELDS = (
    "id", "name", "organization_id", "organization_name", "contact_id", "contact_name", "stage",
    "value", "probability", "expected_revenue", "close_date", "late", "position",
)


@router.get("/pipeline")
def pipeline(conn: Connection = Depends(get_conn)) -> dict:
    since = config.today() - timedelta(days=CLOSED_WINDOW_DAYS)
    columns = []
    for stage in STAGES:
        rows = deal_rows(conn, stage=stage)
        older = 0
        if stage in CLOSED_STAGES:
            shown = [r for r in rows if r["close_date"] >= since]
            older = len(rows) - len(shown)
            rows = shown
        columns.append({
            "stage": stage,
            "label": STAGE_LABELS[stage],
            "usual_probability": USUAL_PROBABILITY[stage],
            "count": len(rows),
            "total_value": sum(r["value"] for r in rows),
            "expected_revenue": sum(r["expected_revenue"] for r in rows),
            "older_count": older,
            "deals": [{k: r[k] for k in CARD_FIELDS} for r in rows],
        })
    open_columns = [c for c in columns if c["stage"] in OPEN_STAGES]
    return {
        "columns": columns,
        "totals": {
            "open_count": sum(c["count"] for c in open_columns),
            "open_value": sum(c["total_value"] for c in open_columns),
            "expected_revenue": sum(c["expected_revenue"] for c in open_columns),
            "late_count": sum(d["late"] for c in open_columns for d in c["deals"]),
        },
        "closed_window_days": CLOSED_WINDOW_DAYS,
    }
