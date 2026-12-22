"""The database: SQLAlchemy Core tables, engine and migrations."""

from __future__ import annotations

from collections.abc import Iterator
from pathlib import Path
from typing import Annotated

from fastapi import Depends, Request
from sqlalchemy import (
    BigInteger,
    Boolean,
    Column,
    Connection,
    Date,
    DateTime,
    Engine,
    Float,
    ForeignKey,
    Integer,
    MetaData,
    String,
    Table,
    Text,
    create_engine,
    event,
    false,
    func,
)
from sqlalchemy.engine import make_url

from . import config

metadata = MetaData()

# Ids go up to 2**53 (R54), more than Postgres's 32-bit Integer holds. SQLite keeps Integer, which is
# already 64-bit there and is what makes an id column its automatic row number.
BigId = BigInteger().with_variant(Integer, "sqlite")


def _who_added() -> list[Column]:
    """Who added and who last changed a record, kept as the id and the email at the time (decision 15).
    Empty for the sample data."""
    return [
        Column("created_by_id", String(100), nullable=True),
        Column("created_by_email", String(254), nullable=True),
        Column("updated_by_id", String(100), nullable=True),
        Column("updated_by_email", String(254), nullable=True),
    ]


def _timestamps() -> list[Column]:
    return [
        Column("created_at", DateTime, nullable=False, server_default=func.current_timestamp()),
        Column("updated_at", DateTime, nullable=False, server_default=func.current_timestamp()),
    ]


organizations = Table(
    "organizations",
    metadata,
    Column("id", BigId, primary_key=True),
    Column("name", String(200, collation="NOCASE"), nullable=False, unique=True),
    Column("website", String(2000), nullable=False),
    Column("industry", String(100), nullable=False),
    Column("notes", Text, nullable=False),
    *_timestamps(),
    *_who_added(),
    sqlite_autoincrement=True,
)

contacts = Table(
    "contacts",
    metadata,
    Column("id", BigId, primary_key=True),
    Column("first_name", String(200), nullable=False),
    Column("last_name", String(200), nullable=False),
    Column("email", String(254), nullable=False),
    Column("phone", String(50), nullable=False),
    Column("job_title", String(200), nullable=False),
    Column(
        "organization_id",
        BigId,
        ForeignKey("organizations.id", ondelete="RESTRICT"),
        nullable=False,
        index=True,
    ),
    Column("status", String(20), nullable=False, server_default="lead"),
    *_timestamps(),
    *_who_added(),
    sqlite_autoincrement=True,
)

deals = Table(
    "deals",
    metadata,
    Column("id", BigId, primary_key=True),
    Column("name", String(200), nullable=False),
    Column(
        "organization_id",
        BigId,
        ForeignKey("organizations.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    ),
    Column("contact_id", BigId, ForeignKey("contacts.id", ondelete="SET NULL"), nullable=True, index=True),
    Column("stage", String(20), nullable=False),
    Column("value", Integer, nullable=False),
    Column("probability", Integer, nullable=False),
    Column("close_date", Date, nullable=False),
    Column("position", Float, nullable=False),
    *_timestamps(),
    *_who_added(),
    sqlite_autoincrement=True,
)

activities = Table(
    "activities",
    metadata,
    Column("id", BigId, primary_key=True),
    Column("type", String(20), nullable=False),
    Column("description", Text, nullable=False),
    Column("occurred_at", DateTime, nullable=False),
    Column("contact_id", BigId, ForeignKey("contacts.id", ondelete="SET NULL"), nullable=True, index=True),
    Column("deal_id", BigId, ForeignKey("deals.id", ondelete="SET NULL"), nullable=True, index=True),
    Column("deal_name", String(200), nullable=True),
    Column("from_stage", String(20), nullable=True),
    Column("to_stage", String(20), nullable=True),
    Column("follow_up_date", Date, nullable=True),
    Column("follow_up_done", Boolean, nullable=False, server_default=false()),
    *_timestamps(),
    *_who_added(),
    sqlite_autoincrement=True,
)


def _enable_foreign_keys(dbapi_connection, _record) -> None:
    cursor = dbapi_connection.cursor()
    cursor.execute("PRAGMA foreign_keys=ON")
    cursor.close()


def _postgres_engine(database_url: str) -> Engine:
    # Supabase's pooler can't reuse prepared statements, so psycopg is told not to make them.
    url = make_url(database_url).set(drivername="postgresql+psycopg")
    return create_engine(url, connect_args={"prepare_threshold": None}, pool_pre_ping=True)


def _sqlite_engine(path: Path) -> Engine:
    path.parent.mkdir(parents=True, exist_ok=True)
    engine = create_engine(f"sqlite:///{path}")
    event.listen(engine, "connect", _enable_foreign_keys)
    return engine


def make_engine(path: Path | None = None, database_url: str | None = None) -> Engine:
    """A SQLite file when a path is given or there is no database_url, else Postgres."""
    if path is None and database_url:
        return _postgres_engine(database_url)
    return _sqlite_engine(path or config.db_path())


def migrate(engine: Engine, revision: str = "head") -> None:
    """Bring the database up to a migration, by default the latest."""
    from alembic import command
    from alembic.config import Config

    cfg = Config(str(Path(__file__).parent / "alembic.ini"))
    cfg.set_main_option("script_location", str(Path(__file__).parent / "migrations"))
    with engine.begin() as connection:
        cfg.attributes["connection"] = connection
        command.upgrade(cfg, revision)


def has_data(engine: Engine) -> bool:
    """True if any table has a row. Seeding wipes every table, so it must only run on a truly
    empty database: deals and activities can exist with no organization."""
    from sqlalchemy import select

    with engine.connect() as conn:
        return any(
            conn.execute(select(t.c.id).limit(1)).first() is not None
            for t in (organizations, contacts, deals, activities)
        )


def get_conn(request: Request) -> Iterator[Connection]:
    """FastAPI dependency: one transaction per request, rolled back on error."""
    with request.app.state.engine.begin() as conn:
        yield conn


# A route's database connection: `conn: Conn`.
Conn = Annotated[Connection, Depends(get_conn)]
