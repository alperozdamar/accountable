"""GET /dashboard."""

from fastapi import APIRouter

from .. import dashboard as figures
from ..db import Conn

router = APIRouter(tags=["dashboard"])


@router.get("/dashboard")
def dashboard(conn: Conn) -> dict:
    return figures.build(conn)
