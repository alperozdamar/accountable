"""Organizations: list, read, add, edit, delete (R11 to R14)."""

from fastapi import APIRouter, Depends, HTTPException, Response
from sqlalchemy import Connection, delete, func, insert, select, update
from sqlalchemy.exc import IntegrityError

from .. import config
from ..db import contacts, deals, get_conn, organizations
from ..queries import contact_rows, deal_rows, organization_rows, require
from ..schemas import OrganizationIn, PathId

router = APIRouter(prefix="/organizations", tags=["organizations"])


def _duplicate(name: str) -> HTTPException:
    return HTTPException(409, f"An organization named {name} already exists.")


def _check_unique(conn: Connection, name: str, own_id: int | None = None) -> None:
    # Compared in Python with casefold(), which handles every letter (Ü and ü too). SQLite's
    # lower() and NOCASE only fold A to Z. The list is small, so reading the names is cheap.
    wanted = name.casefold()
    for other_id, other in conn.execute(select(organizations.c.id, organizations.c.name)):
        if other_id != own_id and other.casefold() == wanted:
            raise _duplicate(name)


def _save(conn: Connection, stmt, name: str):
    # The unique index is the last word, for example when two saves arrive at once.
    try:
        return conn.execute(stmt)
    except IntegrityError:
        raise _duplicate(name) from None


def _counts(conn: Connection, organization_id: int) -> tuple[int, int]:
    n_contacts = conn.execute(
        select(func.count()).select_from(contacts).where(contacts.c.organization_id == organization_id)
    ).scalar_one()
    n_deals = conn.execute(
        select(func.count()).select_from(deals).where(deals.c.organization_id == organization_id)
    ).scalar_one()
    return n_contacts, n_deals


def _plural(n: int, word: str) -> str:
    return f"{n} {word}" + ("" if n == 1 else "s")


@router.get("")
def list_organizations(conn: Connection = Depends(get_conn)) -> list[dict]:
    return organization_rows(conn)


@router.post("", status_code=201)
def add_organization(body: OrganizationIn, conn: Connection = Depends(get_conn)) -> dict:
    _check_unique(conn, body.name)
    stamp = config.now()
    new_id = _save(
        conn, insert(organizations).values(**body.model_dump(), created_at=stamp, updated_at=stamp), body.name
    ).inserted_primary_key[0]
    return organization_rows(conn, new_id)[0]


@router.get("/{organization_id}")
def read_organization(organization_id: PathId, conn: Connection = Depends(get_conn)) -> dict:
    require(conn, organizations, organization_id, "organization")
    row = organization_rows(conn, organization_id)[0]
    row["contacts"] = contact_rows(conn, organization_id=organization_id)
    row["deals"] = deal_rows(conn, organization_id=organization_id)
    return row


@router.put("/{organization_id}")
def edit_organization(organization_id: PathId, body: OrganizationIn, conn: Connection = Depends(get_conn)) -> dict:
    require(conn, organizations, organization_id, "organization")
    _check_unique(conn, body.name, organization_id)
    _save(
        conn,
        update(organizations)
        .where(organizations.c.id == organization_id)
        .values(**body.model_dump(), updated_at=config.now()),
        body.name,
    )
    return organization_rows(conn, organization_id)[0]


@router.get("/{organization_id}/delete-impact")
def organization_delete_impact(organization_id: PathId, conn: Connection = Depends(get_conn)) -> dict:
    org = require(conn, organizations, organization_id, "organization")
    n_contacts, n_deals = _counts(conn, organization_id)
    if n_contacts:
        message = (
            f"{org['name']} has {_plural(n_contacts, 'contact')}. "
            "Move them to another organization or delete them first."
        )
        return {"can_delete": False, "contacts": n_contacts, "deals": n_deals, "message": message}
    return {"can_delete": True, "contacts": 0, "deals": n_deals, "message": None}


@router.delete("/{organization_id}", status_code=204)
def delete_organization(organization_id: PathId, conn: Connection = Depends(get_conn)) -> Response:
    impact = organization_delete_impact(organization_id, conn)
    if not impact["can_delete"]:
        raise HTTPException(409, impact["message"])
    conn.execute(delete(organizations).where(organizations.c.id == organization_id))
    return Response(status_code=204)
