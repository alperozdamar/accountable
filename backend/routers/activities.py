"""Activities: log, edit, delete and mark follow-ups done (R34 to R37)."""

from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import Connection, delete, insert, select, update

from .. import config
from ..db import activities, contacts, deals, get_conn
from ..queries import activity_row, activity_rows, exists, require
from ..schemas import ActivityIn, DoneIn, PathId

router = APIRouter(prefix="/activities", tags=["activities"])


def _links(conn: Connection, body: ActivityIn) -> tuple[int | None, int | None]:
    contact_id, deal_id = body.contact_id, body.deal_id
    if contact_id is not None and not exists(conn, contacts, contact_id):
        raise HTTPException(422, "contact_id: That contact doesn't exist.")
    if deal_id is not None:
        deal = conn.execute(select(deals.c.contact_id).where(deals.c.id == deal_id)).first()
        if deal is None:
            raise HTTPException(422, "deal_id: That deal doesn't exist.")
        # An activity logged on a deal also goes on its main contact's timeline (R35).
        if contact_id is None:
            contact_id = deal.contact_id
    return contact_id, deal_id


def _editable(conn: Connection, activity_id: int) -> dict:
    row = require(conn, activities, activity_id, "activity")
    if row["type"] == "stage_change":
        raise HTTPException(409, "Stage changes are recorded by the app and can't be edited or deleted.")
    return row


@router.get("")
def list_activities(
    contact_id: int | None = Query(None, ge=1),
    deal_id: int | None = Query(None, ge=1),
    conn: Connection = Depends(get_conn),
) -> list[dict]:
    where = []
    if contact_id is not None:
        where.append(activities.c.contact_id == contact_id)
    if deal_id is not None:
        where.append(activities.c.deal_id == deal_id)
    return activity_rows(conn, *where)


@router.post("", status_code=201)
def log_activity(body: ActivityIn, conn: Connection = Depends(get_conn)) -> dict:
    if body.contact_id is None and body.deal_id is None:
        raise HTTPException(422, "contact_id: Choose a contact or a deal for this activity.")
    contact_id, deal_id = _links(conn, body)
    stamp = config.now()
    values = body.model_dump()
    values.update(
        contact_id=contact_id,
        deal_id=deal_id,
        occurred_at=body.occurred_at or stamp,
        created_at=stamp,
        updated_at=stamp,
    )
    new_id = conn.execute(insert(activities).values(**values)).inserted_primary_key[0]
    return activity_row(conn, new_id)


@router.put("/{activity_id}")
def edit_activity(activity_id: PathId, body: ActivityIn, conn: Connection = Depends(get_conn)) -> dict:
    old = _editable(conn, activity_id)
    contact_id, deal_id = _links(conn, body)
    values = body.model_dump()
    values.update(
        contact_id=contact_id,
        deal_id=deal_id,
        occurred_at=body.occurred_at or old["occurred_at"],
        updated_at=config.now(),
    )
    conn.execute(update(activities).where(activities.c.id == activity_id).values(**values))
    return activity_row(conn, activity_id)


@router.delete("/{activity_id}", status_code=204)
def delete_activity(activity_id: PathId, conn: Connection = Depends(get_conn)) -> Response:
    _editable(conn, activity_id)
    conn.execute(delete(activities).where(activities.c.id == activity_id))
    return Response(status_code=204)


@router.post("/{activity_id}/done")
def mark_done(activity_id: PathId, body: DoneIn, conn: Connection = Depends(get_conn)) -> dict:
    row = require(conn, activities, activity_id, "activity")
    if row["follow_up_date"] is None:
        raise HTTPException(409, "This activity has no follow-up to mark done.")
    conn.execute(
        update(activities)
        .where(activities.c.id == activity_id)
        .values(follow_up_done=body.done, updated_at=config.now())
    )
    return activity_row(conn, activity_id)
