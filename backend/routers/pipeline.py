"""The pipeline board (R28, R31, concern 4)."""

from datetime import timedelta

from fastapi import APIRouter

from .. import config
from ..db import Conn
from ..queries import deal_rows
from ..rules import CLOSED_STAGES, CLOSED_WINDOW_DAYS, STAGE_LABELS, STAGES, USUAL_PROBABILITY

router = APIRouter(tags=["pipeline"])

CARD_FIELDS = (
    "id",
    "name",
    "organization_id",
    "organization_name",
    "contact_id",
    "contact_name",
    "stage",
    "value",
    "probability",
    "expected_revenue",
    "close_date",
    "late",
    "position",
)


@router.get("/pipeline")
def pipeline(conn: Conn) -> dict:
    since = config.today() - timedelta(days=CLOSED_WINDOW_DAYS)
    columns = []
    open_rows: list[dict] = []
    for stage in STAGES:
        rows = deal_rows(conn, stage=stage)
        older = 0
        if stage in CLOSED_STAGES:
            shown = [r for r in rows if r["close_date"] >= since]
            older = len(rows) - len(shown)
            rows = shown
        else:
            open_rows += rows
        columns.append(
            {
                "stage": stage,
                "label": STAGE_LABELS[stage],
                "usual_probability": USUAL_PROBABILITY[stage],
                "count": len(rows),
                "total_value": sum(r["value"] for r in rows),
                "expected_revenue": sum(r["expected_revenue"] for r in rows),
                "older_count": older,
                "deals": [{k: r[k] for k in CARD_FIELDS} for r in rows],
            }
        )
    return {
        "columns": columns,
        "totals": {
            "open_count": len(open_rows),
            "open_value": sum(r["value"] for r in open_rows),
            "expected_revenue": sum(r["expected_revenue"] for r in open_rows),
            "late_count": sum(1 for r in open_rows if r["late"]),
        },
        "closed_window_days": CLOSED_WINDOW_DAYS,
    }
