"""Contacts: list with a status filter, read with deals and timeline, add, edit, delete (R15 to R19)."""

from typing import Literal

from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import Connection, delete, func, insert, select, update

from .. import config
from ..auth import CurrentUser
from ..db import Conn, activities, contacts, deals, organizations
from ..queries import contact_rows, created_by, deal_rows, exists, require, timeline, updated_by
from ..schemas import ContactIn, PathId

router = APIRouter(prefix="/contacts", tags=["contacts"])


def _check_organization(conn: Connection, organization_id: int) -> None:
    if not exists(conn, organizations, organization_id):
        raise HTTPException(422, "organization_id: That organization doesn't exist.")


def _row(conn: Connection, contact_id: int) -> dict:
    return contact_rows(conn, contact_id=contact_id)[0]


@router.get("")
def list_contacts(
    conn: Conn,
    status: Literal["lead", "qualified", "customer"] | None = None,
) -> list[dict]:
    return contact_rows(conn, status=status)


@router.post("", status_code=201)
def add_contact(body: ContactIn, conn: Conn, user: CurrentUser) -> dict:
    _check_organization(conn, body.organization_id)
    stamp = config.now()
    new_id = conn.execute(
        insert(contacts)
        .values(**body.model_dump(), **created_by(user), created_at=stamp, updated_at=stamp)
        .returning(contacts.c.id)
    ).scalar_one()
    return _row(conn, new_id)


@router.get("/{contact_id}")
def read_contact(contact_id: PathId, conn: Conn) -> dict:
    require(conn, contacts, contact_id, "contact")
    row = _row(conn, contact_id)
    row["deals"] = deal_rows(conn, contact_id=contact_id)
    row["timeline"] = timeline(conn, contact_id=contact_id)
    return row


@router.put("/{contact_id}")
def edit_contact(contact_id: PathId, body: ContactIn, conn: Conn, user: CurrentUser) -> dict:
    require(conn, contacts, contact_id, "contact")
    _check_organization(conn, body.organization_id)
    stamp = config.now()
    conn.execute(
        update(contacts)
        .where(contacts.c.id == contact_id)
        .values(**body.model_dump(), **updated_by(user), updated_at=stamp)
    )
    # A deal's main contact must work at the deal's organization. When someone moves (R14 asks
    # for this before deleting an organization), their deals there lose them as main contact,
    # so those deals stay editable. The deals and their history are kept.
    conn.execute(
        update(deals)
        .where(
            deals.c.contact_id == contact_id,
            deals.c.organization_id.is_not(None),
            deals.c.organization_id != body.organization_id,
        )
        .values(contact_id=None, **updated_by(user), updated_at=stamp)
    )
    return _row(conn, contact_id)


@router.get("/{contact_id}/delete-impact")
def contact_delete_impact(contact_id: PathId, conn: Conn) -> dict:
    require(conn, contacts, contact_id, "contact")
    n_deals = conn.execute(select(func.count()).select_from(deals).where(deals.c.contact_id == contact_id)).scalar_one()
    n_activities = conn.execute(
        select(func.count()).select_from(activities).where(activities.c.contact_id == contact_id)
    ).scalar_one()
    return {"can_delete": True, "deals": n_deals, "activities": n_activities, "message": None}


@router.delete("/{contact_id}", status_code=204)
def delete_contact(contact_id: PathId, conn: Conn) -> Response:
    require(conn, contacts, contact_id, "contact")
    # Deals and activities are kept: the foreign keys set their contact to empty (R19).
    conn.execute(delete(contacts).where(contacts.c.id == contact_id))
    return Response(status_code=204)
