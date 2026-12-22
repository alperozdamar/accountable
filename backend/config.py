"""Settings and the app's notion of "now", kept in one place so tests can fix them."""

from __future__ import annotations

import os
import re
from collections.abc import Mapping
from dataclasses import dataclass
from datetime import date, datetime, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent

REQUIRED_SETTINGS = ("DATABASE_URL", "SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY")
HOSTNAME = re.compile(r"^[A-Za-z0-9]([A-Za-z0-9.-]*[A-Za-z0-9])?$")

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


def test_auth_enabled() -> bool:
    """The test-only sign-in (R83): needs the flag and a SQLite file, and never works next to Postgres."""
    return (
        os.environ.get("ACCOUNTABLE_TEST_AUTH") == "1"
        and bool(os.environ.get("ACCOUNTABLE_DB"))
        and not os.environ.get("DATABASE_URL")
    )


class SettingsError(RuntimeError):
    """A setting is missing or not usable. The app refuses to start (R77)."""


@dataclass(frozen=True)
class Settings:
    database_url: str | None = None
    supabase_url: str | None = None
    supabase_publishable_key: str | None = None
    allowed_host: str | None = None
    frontend_dist: Path = ROOT / "frontend" / "dist"


def read_env_file(path: Path) -> dict[str, str]:
    """A small .env reader: KEY=value lines, optional quotes, # comments."""
    if not path.is_file():
        return {}
    values = {}
    for line in path.read_text().splitlines():
        line = line.strip().removeprefix("export ")
        if not line or line.startswith("#") or "=" not in line:
            continue
        key, _, value = line.partition("=")
        values[key.strip()] = value.strip().strip("\"'")
    return values


def _allowed_host(value: str | None) -> str | None:
    if not value:
        return None
    if not HOSTNAME.match(value):
        raise SettingsError("ALLOWED_HOSTS must be one hostname, such as accountable.onrender.com.")
    return value.lower()


def load_settings(environ: Mapping[str, str] | None = None, env_file: Path | None = None) -> Settings:
    """Read the settings. With ACCOUNTABLE_DB set (tests, e2e, seed) nothing is required and .env is not read."""
    env = dict(os.environ if environ is None else environ)
    if not env.get("ACCOUNTABLE_DB"):
        env = {**read_env_file(env_file or ROOT / ".env"), **env}
        missing = [name for name in REQUIRED_SETTINGS if not env.get(name)]
        if missing:
            raise SettingsError(f"Missing settings: {', '.join(missing)}. See .env.example.")
    supabase_url = env.get("SUPABASE_URL") or None
    return Settings(
        database_url=env.get("DATABASE_URL") or None,
        supabase_url=supabase_url.rstrip("/") if supabase_url else None,
        supabase_publishable_key=env.get("SUPABASE_PUBLISHABLE_KEY") or None,
        allowed_host=_allowed_host(env.get("ALLOWED_HOSTS")),
    )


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
