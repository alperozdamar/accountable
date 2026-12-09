"""GET /dashboard."""

from fastapi import APIRouter, Depends
from sqlalchemy import Connection

from .. import dashboard as figures
from ..db import get_conn

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def dashboard(conn: Connection = Depends(get_conn)) -> dict:
    return figures.build(conn)
