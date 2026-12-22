"""Deals: list, read with timeline, add, edit, delete, and moves on the board (R20 to R27, R30)."""

from typing import Literal

from fastapi import APIRouter, HTTPException, Response
from sqlalchemy import Connection, delete, func, insert, select, update

from .. import config
from ..auth import CurrentUser, User
from ..db import Conn, activities, contacts, deals, organizations
from ..queries import created_by, deal_row, deal_rows, exists, require, timeline, updated_by
from ..rules import USUAL_PROBABILITY, apply_stage_rules, position_at_top, position_between, renumber, stage_change_text
from ..schemas import DealIn, MoveIn, PathId

router = APIRouter(prefix="/deals", tags=["deals"])

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]


def _check_links(conn: Connection, organization_id: int | None, contact_id: int | None) -> None:
    if organization_id is not None and not exists(conn, organizations, organization_id):
        raise HTTPException(422, "organization_id: That organization doesn't exist.")
    if contact_id is not None:
        contact = conn.execute(select(contacts).where(contacts.c.id == contact_id)).mappings().first()
        if contact is None:
            raise HTTPException(422, "contact_id: That contact doesn't exist.")
        if organization_id is not None and contact["organization_id"] != organization_id:
            raise HTTPException(422, "contact_id: That contact doesn't work at the chosen organization.")


def _top_position(conn: Connection, stage: str, exclude_id: int | None = None) -> float:
    stmt = select(func.min(deals.c.position)).where(deals.c.stage == stage)
    if exclude_id is not None:
        stmt = stmt.where(deals.c.id != exclude_id)
    return position_at_top(conn.execute(stmt).scalar_one())


def _log_stage_change(
    conn: Connection, deal: dict, from_stage: str, to_stage: str, contact_id: int | None, user: User
) -> None:
    stamp = config.now()
    conn.execute(
        insert(activities).values(
            type="stage_change",
            description=stage_change_text(from_stage, to_stage),
            occurred_at=stamp,
            contact_id=contact_id,
            deal_id=deal["id"],
            deal_name=deal["name"],
            from_stage=from_stage,
            to_stage=to_stage,
            follow_up_date=None,
            follow_up_done=False,
            **created_by(user),
            created_at=stamp,
            updated_at=stamp,
        )
    )


@router.get("")
def list_deals(conn: Conn, stage: Stage | None = None) -> list[dict]:
    return deal_rows(conn, stage=stage)


@router.post("", status_code=201)
def add_deal(body: DealIn, conn: Conn, user: CurrentUser) -> dict:
    _check_links(conn, body.organization_id, body.contact_id)
    values = body.model_dump()
    if values["probability"] is None:
        values["probability"] = USUAL_PROBABILITY[body.stage]
    stamp = config.now()
    # A new deal goes to the top of its column (R32), and gets no stage-change entry (R27).
    new_id = conn.execute(
        insert(deals)
        .values(
            **values,
            **created_by(user),
            position=_top_position(conn, body.stage),
            created_at=stamp,
            updated_at=stamp,
        )
        .returning(deals.c.id)
    ).scalar_one()
    return deal_row(conn, new_id)


@router.get("/{deal_id}")
def read_deal(deal_id: PathId, conn: Conn) -> dict:
    row = deal_row(conn, deal_id)
    row["timeline"] = timeline(conn, deal_id=deal_id)
    return row


@router.put("/{deal_id}")
def edit_deal(deal_id: PathId, body: DealIn, conn: Conn, user: CurrentUser) -> dict:
    old = require(conn, deals, deal_id, "deal")
    _check_links(conn, body.organization_id, body.contact_id)
    outcome = apply_stage_rules(
        old_stage=old["stage"],
        new_stage=body.stage,
        old_probability=old["probability"],
        new_probability=body.probability,
        close_date=body.close_date,
        today=config.today(),
    )
    values = body.model_dump()
    values.update(
        probability=outcome.probability, close_date=outcome.close_date, **updated_by(user), updated_at=config.now()
    )
    if body.stage != old["stage"]:
        values["position"] = _top_position(conn, body.stage, exclude_id=deal_id)
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    if body.stage != old["stage"]:
        _log_stage_change(conn, {"id": deal_id, "name": body.name}, old["stage"], body.stage, body.contact_id, user)
    return deal_row(conn, deal_id)


def _neighbour_position(conn: Connection, neighbour_id: int | None, stage: str, deal_id: int) -> float | None:
    if neighbour_id is None:
        return None
    if neighbour_id == deal_id:
        raise HTTPException(422, "A card can't be placed next to itself.")
    row = conn.execute(select(deals.c.stage, deals.c.position).where(deals.c.id == neighbour_id)).first()
    if row is None or row.stage != stage:
        raise HTTPException(409, "The board has changed since it was loaded. Refresh the page and try again.")
    return row.position


def _current_neighbours(conn: Connection, deal: dict) -> tuple[int | None, int | None]:
    column = (
        conn.execute(select(deals.c.id).where(deals.c.stage == deal["stage"]).order_by(deals.c.position, deals.c.id))
        .scalars()
        .all()
    )
    index = column.index(deal["id"])
    above = column[index - 1] if index > 0 else None
    below = column[index + 1] if index + 1 < len(column) else None
    return above, below


@router.post("/{deal_id}/move")
def move_deal(deal_id: PathId, body: MoveIn, conn: Conn, user: CurrentUser) -> dict:
    deal = require(conn, deals, deal_id, "deal")

    if body.stage == deal["stage"] and (body.above_id, body.below_id) == _current_neighbours(conn, deal):
        return deal_row(conn, deal_id)  # dropped where it already was

    above = _neighbour_position(conn, body.above_id, body.stage, deal_id)
    below = _neighbour_position(conn, body.below_id, body.stage, deal_id)
    if above is not None and below is not None and above >= below:
        raise HTTPException(409, "The board has changed since it was loaded. Refresh the page and try again.")

    position = position_between(above, below)
    if position is None:
        # Neighbours too close together: renumber the column, then place the card between them.
        column = (
            conn.execute(
                select(deals.c.id)
                .where(deals.c.stage == body.stage, deals.c.id != deal_id)
                .order_by(deals.c.position, deals.c.id)
            )
            .scalars()
            .all()
        )
        fresh = renumber(list(column))
        for other_id, pos in fresh.items():
            conn.execute(update(deals).where(deals.c.id == other_id).values(position=pos))
        position = position_between(fresh.get(body.above_id), fresh.get(body.below_id))

    values: dict = {"position": position, **updated_by(user), "updated_at": config.now()}
    if body.stage != deal["stage"]:
        outcome = apply_stage_rules(
            old_stage=deal["stage"],
            new_stage=body.stage,
            old_probability=deal["probability"],
            new_probability=None,
            close_date=deal["close_date"],
            today=config.today(),
        )
        values.update(stage=body.stage, probability=outcome.probability, close_date=outcome.close_date)
        _log_stage_change(conn, deal, deal["stage"], body.stage, deal["contact_id"], user)
    conn.execute(update(deals).where(deals.c.id == deal_id).values(**values))
    return deal_row(conn, deal_id)


@router.get("/{deal_id}/delete-impact")
def deal_delete_impact(deal_id: PathId, conn: Conn) -> dict:
    require(conn, deals, deal_id, "deal")
    n_activities = conn.execute(
        select(func.count()).select_from(activities).where(activities.c.deal_id == deal_id)
    ).scalar_one()
    return {"can_delete": True, "activities": n_activities, "message": None}


@router.delete("/{deal_id}", status_code=204)
def delete_deal(deal_id: PathId, conn: Conn) -> Response:
    require(conn, deals, deal_id, "deal")
    # Activities are kept with no deal (R23); stage changes keep the deal's name (concern 6).
    conn.execute(delete(deals).where(deals.c.id == deal_id))
    return Response(status_code=204)
