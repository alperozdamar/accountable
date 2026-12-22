"""Shared selects: list rows with counts and totals, deal rows and timelines."""

from __future__ import annotations

from typing import Any

from fastapi import HTTPException
from sqlalchemy import Connection, Table, and_, case, func, literal, select, true

from . import config
from .auth import User
from .db import activities, contacts, deals, organizations
from .rules import OPEN_STAGES, expected_revenue, is_late


def updated_by(user: User) -> dict[str, str]:
    return {"updated_by_id": user.id, "updated_by_email": user.email}


def created_by(user: User) -> dict[str, str]:
    """The columns to set when a record is added: the user is both its author and its last editor."""
    return {"created_by_id": user.id, "created_by_email": user.email, **updated_by(user)}


def require(conn: Connection, table: Table, record_id: int, label: str) -> dict[str, Any]:
    row = conn.execute(select(table).where(table.c.id == record_id)).mappings().first()
    if row is None:
        raise HTTPException(404, f"That {label} doesn't exist. It may have been deleted.")
    return dict(row)


def exists(conn: Connection, table: Table, record_id: int) -> bool:
    return conn.execute(select(table.c.id).where(table.c.id == record_id)).first() is not None


# --- Organizations -------------------------------------------------------------------------


def organization_rows(conn: Connection, organization_id: int | None = None) -> list[dict]:
    contact_counts = (
        select(contacts.c.organization_id, func.count().label("n")).group_by(contacts.c.organization_id).subquery()
    )
    open_deals = (
        select(
            deals.c.organization_id,
            func.count().label("n"),
            func.sum(deals.c.value).label("value"),
        )
        .where(deals.c.stage.in_(OPEN_STAGES))
        .group_by(deals.c.organization_id)
        .subquery()
    )
    stmt = (
        select(
            organizations,
            func.coalesce(contact_counts.c.n, 0).label("contact_count"),
            func.coalesce(open_deals.c.n, 0).label("open_deal_count"),
            func.coalesce(open_deals.c.value, 0).label("open_value"),
        )
        .outerjoin(contact_counts, contact_counts.c.organization_id == organizations.c.id)
        .outerjoin(open_deals, open_deals.c.organization_id == organizations.c.id)
        .order_by(organizations.c.name)
    )
    if organization_id is not None:
        stmt = stmt.where(organizations.c.id == organization_id)
    return [dict(r) for r in conn.execute(stmt).mappings()]


# --- Contacts ------------------------------------------------------------------------------


def contact_rows(
    conn: Connection, *, status: str | None = None, organization_id: int | None = None, contact_id: int | None = None
) -> list[dict]:
    stmt = (
        select(contacts, organizations.c.name.label("organization_name"))
        .join(organizations, organizations.c.id == contacts.c.organization_id)
        .order_by(contacts.c.last_name, contacts.c.first_name, contacts.c.id)
    )
    if status:
        stmt = stmt.where(contacts.c.status == status)
    if organization_id is not None:
        stmt = stmt.where(contacts.c.organization_id == organization_id)
    if contact_id is not None:
        stmt = stmt.where(contacts.c.id == contact_id)
    return [dict(r) for r in conn.execute(stmt).mappings()]


# --- Deals ---------------------------------------------------------------------------------


def _contact_name():
    return (contacts.c.first_name + literal(" ") + contacts.c.last_name).label("contact_name")


def deal_rows(
    conn: Connection,
    *,
    stage: str | None = None,
    organization_id: int | None = None,
    contact_id: int | None = None,
    deal_id: int | None = None,
    order_by=None,
) -> list[dict]:
    stmt = (
        select(deals, organizations.c.name.label("organization_name"), _contact_name())
        .outerjoin(organizations, organizations.c.id == deals.c.organization_id)
        .outerjoin(contacts, contacts.c.id == deals.c.contact_id)
    )
    if stage:
        stmt = stmt.where(deals.c.stage == stage)
    if organization_id is not None:
        stmt = stmt.where(deals.c.organization_id == organization_id)
    if contact_id is not None:
        stmt = stmt.where(deals.c.contact_id == contact_id)
    if deal_id is not None:
        stmt = stmt.where(deals.c.id == deal_id)
    stage_order = case({s: i for i, s in enumerate(OPEN_STAGES + ["won", "lost"])}, value=deals.c.stage)
    stmt = stmt.order_by(*(order_by or [stage_order, deals.c.position, deals.c.id]))
    today = config.today()
    rows = []
    for r in conn.execute(stmt).mappings():
        row = dict(r)
        row["expected_revenue"] = expected_revenue(row["value"], row["probability"])
        row["late"] = is_late(row["stage"], row["close_date"], today)
        rows.append(row)
    return rows


def deal_row(conn: Connection, deal_id: int) -> dict:
    rows = deal_rows(conn, deal_id=deal_id)
    if not rows:
        raise HTTPException(404, "That deal doesn't exist. It may have been deleted.")
    return rows[0]


# --- Activities ----------------------------------------------------------------------------


def activity_rows(conn: Connection, *where, limit: int | None = None, order_by=None) -> list[dict]:
    current_deal = deals.alias("current_deal")
    # The organization comes from the deal, else from the contact.
    org_id = func.coalesce(current_deal.c.organization_id, contacts.c.organization_id)
    stmt = (
        select(
            activities,
            _contact_name(),
            func.coalesce(current_deal.c.name, activities.c.deal_name).label("deal_label"),
            organizations.c.id.label("organization_id"),
            organizations.c.name.label("organization_name"),
        )
        .outerjoin(contacts, contacts.c.id == activities.c.contact_id)
        .outerjoin(current_deal, current_deal.c.id == activities.c.deal_id)
        .outerjoin(organizations, organizations.c.id == org_id)
        .where(and_(true(), *where))
        .order_by(*(order_by or [activities.c.occurred_at.desc(), activities.c.id.desc()]))
    )
    if limit:
        stmt = stmt.limit(limit)
    rows = []
    for r in conn.execute(stmt).mappings():
        row = dict(r)
        row["deal_deleted"] = row["deal_id"] is None and row["deal_name"] is not None
        row["deal_name"] = row.pop("deal_label")
        rows.append(row)
    return rows


def activity_row(conn: Connection, activity_id: int) -> dict:
    rows = activity_rows(conn, activities.c.id == activity_id)
    if not rows:
        raise HTTPException(404, "That activity doesn't exist. It may have been deleted.")
    return rows[0]


def timeline(conn: Connection, *, contact_id: int | None = None, deal_id: int | None = None) -> list[dict]:
    if contact_id is not None:
        return activity_rows(conn, activities.c.contact_id == contact_id)
    return activity_rows(conn, activities.c.deal_id == deal_id)
