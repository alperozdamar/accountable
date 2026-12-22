from collections import Counter
from datetime import timedelta

import pytest
from sqlalchemy import select

from backend import config
from backend.db import activities, contacts, deals, organizations
from backend.seed import build, main, seed


def _rows(engine, table):
    with engine.connect() as conn:
        return [dict(r._mapping) for r in conn.execute(select(table))]


def _months_back(today, n):
    y, m = today.year, today.month - n
    while m < 1:
        m += 12
        y -= 1
    return y, m


def test_counts(engine):
    counts = seed(engine)
    assert 18 <= counts["organizations"] <= 22
    assert 55 <= counts["contacts"] <= 65
    assert 40 <= counts["deals"] <= 50
    assert 140 <= counts["activities"] <= 160
    assert len(_rows(engine, organizations)) == counts["organizations"]


def test_variety(engine):
    seed(engine)
    assert len({o["industry"] for o in _rows(engine, organizations)}) >= 6
    assert {c["status"] for c in _rows(engine, contacts)} == {"lead", "qualified", "customer"}
    assert {d["stage"] for d in _rows(engine, deals)} == {"new", "qualified", "proposal", "negotiation", "won", "lost"}
    values = [d["value"] for d in _rows(engine, deals)]
    assert sum(5000 <= v <= 250000 for v in values) / len(values) > 0.9


def test_won_and_lost_every_month(engine, fixed_today):
    seed(engine)
    closed = [
        (d["stage"], (d["close_date"].year, d["close_date"].month))
        for d in _rows(engine, deals)
        if d["stage"] in ("won", "lost")
    ]
    for n in range(12):
        month = _months_back(fixed_today, n)
        assert ("won", month) in closed, f"no Won deal in {month}"
        assert ("lost", month) in closed, f"no Lost deal in {month}"
    assert all(d["close_date"] <= fixed_today for d in _rows(engine, deals) if d["stage"] in ("won", "lost"))


def test_open_deals_due_ahead_and_late(engine, fixed_today):
    seed(engine)
    open_deals = [d for d in _rows(engine, deals) if d["stage"] in ("new", "qualified", "proposal", "negotiation")]
    for n in (0, 1, 2):
        start = fixed_today + timedelta(days=30 * n)
        end = start + timedelta(days=30)
        assert any(start <= d["close_date"] < end for d in open_deals), f"no deal due in month {n + 1} ahead"
    assert sum(d["close_date"] < fixed_today for d in open_deals) >= 4


def test_follow_ups(engine, fixed_today):
    seed(engine)
    pending = [a for a in _rows(engine, activities) if a["follow_up_date"] and not a["follow_up_done"]]
    overdue = [a for a in pending if a["follow_up_date"] < fixed_today]
    upcoming = [a for a in pending if fixed_today <= a["follow_up_date"] <= fixed_today + timedelta(days=14)]
    assert len(overdue) >= 5
    assert len(upcoming) >= 5


def test_activities_over_past_year_and_never_in_future(engine, fixed_today):
    seed(engine)
    rows = _rows(engine, activities)
    assert all(a["occurred_at"] <= config.now() for a in rows)
    assert min(a["occurred_at"].date() for a in rows) >= fixed_today - timedelta(days=366)
    assert min(a["occurred_at"].date() for a in rows) <= fixed_today - timedelta(days=300)
    kinds = Counter(a["type"] for a in rows)
    assert set(kinds) == {"note", "call", "email", "stage_change"}


def test_stage_changes_for_deals_past_new(engine):
    seed(engine)
    changed = {a["deal_id"] for a in _rows(engine, activities) if a["type"] == "stage_change"}
    for d in _rows(engine, deals):
        if d["stage"] != "new":
            assert d["id"] in changed, d["name"]


def test_deal_contacts_belong_to_deal_organization(engine):
    seed(engine)
    org_of = {c["id"]: c["organization_id"] for c in _rows(engine, contacts)}
    for d in _rows(engine, deals):
        if d["contact_id"]:
            assert org_of[d["contact_id"]] == d["organization_id"], d["name"]


def test_positions_set_in_each_column(engine):
    seed(engine)
    by_stage: dict[str, list[float]] = {}
    for d in _rows(engine, deals):
        by_stage.setdefault(d["stage"], []).append(d["position"])
    for positions in by_stage.values():
        assert len(set(positions)) == len(positions)


def test_same_data_on_two_runs(engine, fixed_today):
    first = build(fixed_today, config.now())
    second = build(fixed_today, config.now())
    assert first == second
    seed(engine)
    a = _rows(engine, deals)
    seed(engine)
    b = _rows(engine, deals)
    strip = lambda rows: [{k: v for k, v in r.items() if k not in ("created_at", "updated_at")} for r in rows]
    assert strip(a) == strip(b)


def test_dates_follow_the_day_it_runs(fixed_today):
    later = fixed_today + timedelta(days=200)
    config.fix_today(later)
    rows = build(later, config.now())
    late = [
        d
        for d in rows["deals"]
        if d["stage"] in ("new", "qualified", "proposal", "negotiation") and d["close_date"] < later
    ]
    assert len(late) >= 4


def test_seed_command_refuses_when_database_url_is_set(monkeypatch, db_file):
    monkeypatch.setenv("DATABASE_URL", "postgresql://db.example/accountable")
    with pytest.raises(SystemExit) as refusal:
        main()
    assert "DATABASE_URL" in str(refusal.value)
    assert not db_file.exists()


def test_seeded_records_have_no_user(engine):
    seed(engine)
    for t in (organizations, contacts, deals, activities):
        for row in _rows(engine, t):
            assert row["created_by_id"] is None and row["created_by_email"] is None
            assert row["updated_by_id"] is None and row["updated_by_email"] is None
