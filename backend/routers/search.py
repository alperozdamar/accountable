"""Search for the top bar: organizations, contacts and deals by part of a name (R72 to R76)."""

from typing import Annotated

from fastapi import APIRouter, Query
from sqlalchemy import ColumnElement, Connection, Select, func, literal, select

from ..db import Conn, contacts, deals, organizations

router = APIRouter(tags=["search"])

MAX_QUERY = 200
MIN_QUERY = 2
PER_GROUP = 5


def _contains(column: ColumnElement, text: str) -> ColumnElement:
    """Case-insensitive "contains" that runs the same on SQLite and Postgres, with %, _ and \\ taken literally."""
    escaped = text.lower().replace("\\", "\\\\").replace("%", "\\%").replace("_", "\\_")
    return func.lower(column).like(f"%{escaped}%", escape="\\")


def _top(conn: Connection, stmt: Select, order_by: ColumnElement) -> list[dict]:
    return [
        dict(r) for r in conn.execute(stmt.order_by(order_by, stmt.selected_columns[0]).limit(PER_GROUP)).mappings()
    ]


def _organizations(conn: Connection, text: str) -> list[dict]:
    stmt = select(organizations.c.id, organizations.c.name).where(_contains(organizations.c.name, text))
    return _top(conn, stmt, organizations.c.name)


def _contacts(conn: Connection, text: str) -> list[dict]:
    full_name = contacts.c.first_name + literal(" ") + contacts.c.last_name
    stmt = (
        select(contacts.c.id, full_name.label("name"), organizations.c.name.label("organization_name"))
        .join(organizations, organizations.c.id == contacts.c.organization_id)
        .where(
            _contains(contacts.c.first_name, text) | _contains(contacts.c.last_name, text) | _contains(full_name, text)
        )
    )
    return _top(conn, stmt, full_name)


def _deals(conn: Connection, text: str) -> list[dict]:
    stmt = (
        select(deals.c.id, deals.c.name, organizations.c.name.label("organization_name"), deals.c.stage)
        .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
        .where(_contains(deals.c.name, text))
    )
    return _top(conn, stmt, deals.c.name)


@router.get("/search")
def search(conn: Conn, q: Annotated[str, Query(max_length=MAX_QUERY)] = "") -> dict:
    text = q.strip()
    if len(text) < MIN_QUERY:
        return {"organizations": [], "contacts": [], "deals": []}
    return {
        "organizations": _organizations(conn, text),
        "contacts": _contacts(conn, text),
        "deals": _deals(conn, text),
    }
