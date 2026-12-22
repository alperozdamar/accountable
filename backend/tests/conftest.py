"""Shared fixtures: a fresh database file per test, a fixed today(), and a small known data set."""

from __future__ import annotations

from datetime import date, datetime

import pytest
from fastapi.testclient import TestClient
from sqlalchemy import insert

from backend import config
from backend.db import activities, contacts, deals, make_engine, migrate, organizations
from backend.main import create_app
from backend.schemas import USER_COLUMNS

TODAY = date(2026, 12, 9)  # a Wednesday
ANN = "ann@example.com"


def bearer(email: str = ANN) -> dict[str, str]:
    """The test-only sign-in header (R83), for an app started with ACCOUNTABLE_TEST_AUTH=1."""
    return {"Authorization": f"Bearer test:{email}"}


def editable(record: dict) -> dict:
    """A record read from the API, as a form would send it back: without the columns the app sets."""
    return {k: v for k, v in record.items() if k not in USER_COLUMNS}


@pytest.fixture(autouse=True)
def fixed_today():
    config.fix_today(TODAY)
    yield TODAY
    config.fix_today(None)


@pytest.fixture(autouse=True)
def test_client_host(monkeypatch):
    """TestClient sends Host: testserver. Allow it in tests only; the real list stays the same."""
    from backend import main

    monkeypatch.setattr(main, "ALLOWED_HOSTS", [*main.ALLOWED_HOSTS, "testserver"])


@pytest.fixture
def db_file(tmp_path, monkeypatch):
    path = tmp_path / "test.db"
    monkeypatch.setenv("ACCOUNTABLE_DB", str(path))
    for name in ("ACCOUNTABLE_TEST_RESET", "ACCOUNTABLE_TEST_AUTH", "DATABASE_URL", "ALLOWED_HOSTS"):
        monkeypatch.delenv(name, raising=False)
    return path


@pytest.fixture
def test_auth(db_file, monkeypatch):
    """Turns on the test-only sign-in, as the e2e web server does."""
    monkeypatch.setenv("ACCOUNTABLE_TEST_AUTH", "1")


@pytest.fixture
def engine(db_file):
    eng = make_engine(db_file)
    migrate(eng)
    yield eng
    eng.dispose()


@pytest.fixture
def client(db_file, test_auth):
    """An app on an empty, migrated database, signed in as ann@example.com."""
    with TestClient(create_app(db_file, seed_if_empty=False), headers=bearer()) as c:
        yield c


@pytest.fixture
def signed_out_client(db_file, test_auth):
    """The same app with no token."""
    with TestClient(create_app(db_file, seed_if_empty=False)) as c:
        yield c


@pytest.fixture
def seeded_client(db_file, test_auth):
    """An app on a new database, which it fills with the sample data, signed in as ann@example.com."""
    with TestClient(create_app(db_file), headers=bearer()) as c:
        yield c


def at(d: date, hour: int = 10, minute: int = 0) -> datetime:
    return datetime(d.year, d.month, d.day, hour, minute)


KNOWN = {
    "organizations": [
        {"id": 1, "name": "Acme Corp", "website": "https://acme.test", "industry": "Software", "notes": ""},
        {"id": 2, "name": "Beta Health", "website": "", "industry": "Healthcare", "notes": ""},
        {"id": 3, "name": "Gamma Empty", "website": "", "industry": "Retail", "notes": ""},
    ],
    "contacts": [
        {
            "id": 1,
            "first_name": "Ann",
            "last_name": "Able",
            "email": "ann@acme.test",
            "phone": "",
            "job_title": "CTO",
            "organization_id": 1,
            "status": "customer",
        },
        {
            "id": 2,
            "first_name": "Bob",
            "last_name": "Baker",
            "email": "",
            "phone": "",
            "job_title": "",
            "organization_id": 1,
            "status": "lead",
        },
        {
            "id": 3,
            "first_name": "Cat",
            "last_name": "Cole",
            "email": "",
            "phone": "",
            "job_title": "",
            "organization_id": 2,
            "status": "qualified",
        },
    ],
    # value, probability and close dates chosen so every dashboard figure is easy to check by hand.
    "deals": [
        {
            "id": 1,
            "name": "Acme new",
            "organization_id": 1,
            "contact_id": 1,
            "stage": "new",
            "value": 10000,
            "probability": 10,
            "close_date": date(2027, 1, 8),
            "position": 1000,
        },
        {
            "id": 2,
            "name": "Acme proposal",
            "organization_id": 1,
            "contact_id": None,
            "stage": "proposal",
            "value": 20000,
            "probability": 50,
            "close_date": date(2026, 12, 4),
            "position": 1000,
        },
        {
            "id": 3,
            "name": "Beta negotiation",
            "organization_id": 2,
            "contact_id": 3,
            "stage": "negotiation",
            "value": 40000,
            "probability": 75,
            "close_date": date(2026, 12, 19),
            "position": 1000,
        },
        {
            "id": 4,
            "name": "Acme won Dec",
            "organization_id": 1,
            "contact_id": 1,
            "stage": "won",
            "value": 30000,
            "probability": 100,
            "close_date": date(2026, 12, 3),
            "position": 1000,
        },
        {
            "id": 5,
            "name": "Beta won Oct",
            "organization_id": 2,
            "contact_id": None,
            "stage": "won",
            "value": 50000,
            "probability": 100,
            "close_date": date(2026, 10, 15),
            "position": 2000,
        },
        {
            "id": 6,
            "name": "Acme lost Nov",
            "organization_id": 1,
            "contact_id": None,
            "stage": "lost",
            "value": 25000,
            "probability": 0,
            "close_date": date(2026, 11, 20),
            "position": 1000,
        },
        {
            "id": 7,
            "name": "Old lost",
            "organization_id": None,
            "contact_id": None,
            "stage": "lost",
            "value": 5000,
            "probability": 0,
            "close_date": date(2025, 11, 30),
            "position": 2000,
        },
        {
            "id": 8,
            "name": "Old won",
            "organization_id": None,
            "contact_id": None,
            "stage": "won",
            "value": 1000,
            "probability": 100,
            "close_date": date(2025, 12, 15),
            "position": 3000,
        },
        {
            "id": 9,
            "name": "Summer won",
            "organization_id": 2,
            "contact_id": None,
            "stage": "won",
            "value": 7000,
            "probability": 100,
            "close_date": date(2026, 8, 1),
            "position": 4000,
        },
    ],
    "activities": [
        {
            "id": 1,
            "type": "call",
            "description": "Overdue call",
            "occurred_at": at(date(2026, 12, 1)),
            "contact_id": 1,
            "deal_id": 1,
            "follow_up_date": date(2026, 12, 6),
            "follow_up_done": False,
        },
        {
            "id": 2,
            "type": "email",
            "description": "Very overdue email",
            "occurred_at": at(date(2026, 11, 1)),
            "contact_id": 3,
            "deal_id": None,
            "follow_up_date": date(2026, 11, 10),
            "follow_up_done": False,
        },
        {
            "id": 3,
            "type": "note",
            "description": "Done follow-up",
            "occurred_at": at(date(2026, 11, 2)),
            "contact_id": 1,
            "deal_id": None,
            "follow_up_date": date(2026, 11, 5),
            "follow_up_done": True,
        },
        {
            "id": 4,
            "type": "call",
            "description": "Upcoming call",
            "occurred_at": at(date(2026, 12, 8)),
            "contact_id": 2,
            "deal_id": None,
            "follow_up_date": date(2026, 12, 14),
            "follow_up_done": False,
        },
        {
            "id": 5,
            "type": "note",
            "description": "Too far ahead",
            "occurred_at": at(date(2026, 12, 7)),
            "contact_id": 2,
            "deal_id": None,
            "follow_up_date": date(2026, 12, 30),
            "follow_up_done": False,
        },
        {
            "id": 6,
            "type": "note",
            "description": "Unlinked note",
            "occurred_at": at(date(2026, 12, 8), 15),
            "contact_id": None,
            "deal_id": None,
            "follow_up_date": date(2026, 12, 11),
            "follow_up_done": False,
        },
        {
            "id": 7,
            "type": "stage_change",
            "description": "Moved from Negotiation to Won",
            "occurred_at": at(date(2026, 12, 3), 16),
            "contact_id": 1,
            "deal_id": 4,
            "deal_name": "Acme won Dec",
            "from_stage": "negotiation",
            "to_stage": "won",
            "follow_up_date": None,
            "follow_up_done": False,
        },
        {
            "id": 8,
            "type": "stage_change",
            "description": "Moved from Proposal to Negotiation",
            "occurred_at": at(date(2026, 11, 30), 16),
            "contact_id": None,
            "deal_id": None,
            "deal_name": "A deleted deal",
            "from_stage": "proposal",
            "to_stage": "negotiation",
            "follow_up_date": None,
            "follow_up_done": False,
        },
    ],
}


def load_known(engine) -> None:
    with engine.begin() as conn:
        for t in (organizations, contacts, deals, activities):
            # A bulk insert takes its columns from the first row, so give every row every key.
            keys = {k for row in KNOWN[t.name] for k in row}
            conn.execute(insert(t), [{k: row.get(k) for k in keys} for row in KNOWN[t.name]])


@pytest.fixture
def known_client(db_file, test_auth):
    """An app on a database holding the small known data set."""
    eng = make_engine(db_file)
    migrate(eng)
    load_known(eng)
    eng.dispose()
    with TestClient(create_app(db_file, seed_if_empty=False), headers=bearer()) as c:
        yield c
