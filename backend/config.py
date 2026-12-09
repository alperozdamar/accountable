"""Settings and the app's notion of "now", kept in one place so tests can fix them."""

from __future__ import annotations

import os
from datetime import date, datetime, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

_fixed_today: date | None = None


def db_path() -> Path:
    """The SQLite file: ACCOUNTABLE_DB if set, else data/accountable.db."""
    value = os.environ.get("ACCOUNTABLE_DB")
    path = Path(value) if value else ROOT / "data" / "accountable.db"
    if not path.is_absolute():
        path = ROOT / path
    return path


def test_reset_enabled() -> bool:
    return os.environ.get("ACCOUNTABLE_TEST_RESET") == "1"


def fix_today(value: date | None) -> None:
    """Pin today() (and now()) to a date, or pass None to follow the clock again."""
    global _fixed_today
    _fixed_today = value


def today() -> date:
    return _fixed_today if _fixed_today is not None else date.today()


def now() -> datetime:
    """Local time without a zone, to the second."""
    if _fixed_today is not None:
        return datetime.combine(_fixed_today, time(12, 0))
    return datetime.now().replace(microsecond=0)
