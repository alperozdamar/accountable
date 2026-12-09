from backend.dashboard import months_ending
from datetime import date


def _dash(client):
    return client.get("/api/dashboard").json()


def test_tiles(known_client):
    t = _dash(known_client)["tiles"]
    assert t["open_pipeline"] == {"value": 70000, "count": 3}
    assert t["expected_revenue"] == 41000
    assert t["won_this_month"] == {"value": 30000, "count": 1}
    assert t["win_rate"] == {"rate": 0.75, "won": 3, "lost": 1}


def test_monthly_points(known_client):
    monthly = _dash(known_client)["monthly"]
    assert len(monthly) == 12
    assert monthly[0]["month"] == "2026-01" and monthly[-1]["month"] == "2026-12"
    by_month = {m["month"]: m for m in monthly}
    assert by_month["2026-12"] == {"month": "2026-12", "won_value": 30000, "won_count": 1}
    assert by_month["2026-10"]["won_value"] == 50000
    assert by_month["2026-08"]["won_count"] == 1
    assert sum(m["won_count"] for m in monthly) == 3


def test_months_cross_the_year():
    assert months_ending(date(2026, 3, 31))[:3] == [(2025, 4), (2025, 5), (2025, 6)]
    assert months_ending(date(2026, 3, 31))[-1] == (2026, 3)


def test_funnel(known_client):
    funnel = {f["stage"]: (f["count"], f["value"]) for f in _dash(known_client)["funnel"]}
    assert list(funnel) == ["new", "qualified", "proposal", "negotiation", "won"]
    assert funnel == {
        "new": (7, 158000),
        "qualified": (6, 148000),
        "proposal": (6, 148000),
        "negotiation": (5, 128000),
        "won": (4, 88000),
    }


def test_open_by_stage(known_client):
    rows = {r["stage"]: (r["count"], r["value"], r["expected_revenue"]) for r in _dash(known_client)["open_by_stage"]}
    assert rows == {"new": (1, 10000, 1000), "qualified": (0, 0, 0), "proposal": (1, 20000, 10000),
                    "negotiation": (1, 40000, 30000)}


def test_recent_activity(known_client):
    recent = _dash(known_client)["recent_activity"]
    assert [a["id"] for a in recent] == [6, 4, 5, 7, 1, 8, 3, 2]
    deleted = next(a for a in recent if a["id"] == 8)
    assert deleted["deal_deleted"] is True and deleted["deal_name"] == "A deleted deal"
    unlinked = next(a for a in recent if a["id"] == 6)
    assert unlinked["contact_id"] is None and unlinked["deal_id"] is None


def test_recent_activity_keeps_ten_newest(known_client):
    for i in range(12):
        known_client.post("/api/activities", json={"type": "note", "description": f"n{i}", "contact_id": 1})
    recent = _dash(known_client)["recent_activity"]
    assert len(recent) == 10 and all(a["description"].startswith("n") for a in recent)


def test_follow_ups(known_client):
    f = _dash(known_client)["follow_ups"]
    assert [a["id"] for a in f["overdue"]] == [2, 1]
    assert [a["id"] for a in f["upcoming"]] == [6, 4]  # includes the unlinked note; 30 Dec is too far


def test_figures_follow_changes(known_client):
    known_client.post("/api/deals/3/move", json={"stage": "won"})
    d = _dash(known_client)
    assert d["tiles"]["won_this_month"] == {"value": 70000, "count": 2}
    assert d["tiles"]["open_pipeline"] == {"value": 30000, "count": 2}
    assert d["recent_activity"][0]["description"] == "Moved from Negotiation to Won"
    known_client.post("/api/activities/1/done", json={"done": True})
    assert [a["id"] for a in _dash(known_client)["follow_ups"]["overdue"]] == [2]
    known_client.post("/api/activities", json={"type": "call", "description": "Call back", "contact_id": 2,
                                                "follow_up_date": "2026-12-10"})
    assert len(_dash(known_client)["follow_ups"]["upcoming"]) == 3


def test_empty_database(client):
    d = _dash(client)
    assert d["tiles"]["win_rate"]["rate"] is None
    assert d["tiles"]["open_pipeline"] == {"value": 0, "count": 0}
    assert len(d["monthly"]) == 12 and d["recent_activity"] == []
