from itertools import pairwise

from sqlalchemy import select, update

from backend.db import deals, make_engine
from backend.tests.conftest import editable


def _column(client, stage):
    return next(c for c in client.get("/api/pipeline").json()["columns"] if c["stage"] == stage)


def _ids(client, stage):
    return [d["id"] for d in _column(client, stage)["deals"]]


def _add(client, name, stage="proposal"):
    return client.post(
        "/api/deals", json={"name": name, "stage": stage, "value": 1000, "close_date": "2027-03-01"}
    ).json()["id"]


def test_move_to_another_column(known_client):
    r = known_client.post("/api/deals/1/move", json={"stage": "proposal", "above_id": 2})
    assert r.status_code == 200
    d = r.json()
    assert d["stage"] == "proposal" and d["probability"] == 50
    assert _ids(known_client, "proposal") == [2, 1]
    assert _ids(known_client, "new") == []
    timeline = known_client.get("/api/deals/1").json()["timeline"]
    assert timeline[0]["description"] == "Moved from New to Proposal"


def test_move_into_empty_column(known_client):
    r = known_client.post("/api/deals/1/move", json={"stage": "qualified"})
    assert r.json()["stage"] == "qualified" and r.json()["probability"] == 25
    assert _ids(known_client, "qualified") == [1]


def test_move_within_column_keeps_position(known_client):
    a, b = _add(known_client, "A"), _add(known_client, "B")
    # New deals go to the top: B, A, then deal 2.
    assert _ids(known_client, "proposal") == [b, a, 2]
    known_client.post(f"/api/deals/{b}/move", json={"stage": "proposal", "above_id": 2})
    assert _ids(known_client, "proposal") == [a, 2, b]
    known_client.post(f"/api/deals/{b}/move", json={"stage": "proposal", "above_id": a, "below_id": 2})
    assert _ids(known_client, "proposal") == [a, b, 2]
    d = known_client.get(f"/api/deals/{b}").json()
    assert d["probability"] == 50
    assert [x for x in d["timeline"] if x["type"] == "stage_change"] == []


def test_move_to_won_and_lost_sets_today(known_client, fixed_today):
    d = known_client.post("/api/deals/3/move", json={"stage": "won", "below_id": 4}).json()
    assert d["close_date"] == fixed_today.isoformat() and d["probability"] == 100
    d = known_client.post("/api/deals/2/move", json={"stage": "lost"}).json()
    assert d["stage"] == "lost" and d["close_date"] == fixed_today.isoformat() and d["probability"] == 0


def test_move_ignores_hand_set_probability(known_client):
    d = known_client.get("/api/deals/1").json()
    known_client.put("/api/deals/1", json={**editable(d), "probability": 42})
    assert known_client.post("/api/deals/1/move", json={"stage": "negotiation"}).json()["probability"] == 75


def test_moving_onto_same_place_changes_nothing(known_client):
    a, b = _add(known_client, "A"), _add(known_client, "B")
    before = known_client.get(f"/api/deals/{a}").json()
    r = known_client.post(f"/api/deals/{a}/move", json={"stage": "proposal", "above_id": b, "below_id": 2})
    assert r.status_code == 200
    after = known_client.get(f"/api/deals/{a}").json()
    assert after["position"] == before["position"] and after["updated_at"] == before["updated_at"]
    assert after["timeline"] == before["timeline"]


def test_neighbour_in_other_column_is_refused(known_client):
    r = known_client.post("/api/deals/1/move", json={"stage": "proposal", "above_id": 3})
    assert r.status_code == 409 and "Refresh" in r.json()["detail"]
    assert known_client.get("/api/deals/1").json()["stage"] == "new"


def test_renumbers_when_neighbours_too_close(known_client, db_file):
    a, b, c = _add(known_client, "A"), _add(known_client, "B"), _add(known_client, "C")
    engine = make_engine(db_file)
    with engine.begin() as conn:
        conn.execute(update(deals).where(deals.c.id == c).values(position=1.0))
        conn.execute(update(deals).where(deals.c.id == b).values(position=1.0005))
        conn.execute(update(deals).where(deals.c.id == a).values(position=5.0))
    r = known_client.post("/api/deals/1/move", json={"stage": "proposal", "above_id": c, "below_id": b})
    assert r.status_code == 200
    assert _ids(known_client, "proposal") == [c, 1, b, a, 2]
    with engine.connect() as conn:
        positions = (
            conn.execute(select(deals.c.position).where(deals.c.stage == "proposal").order_by(deals.c.position))
            .scalars()
            .all()
        )
    engine.dispose()
    gaps = [y - x for x, y in pairwise(positions)]
    assert min(gaps) > 100


def test_unknown_deal_404(known_client):
    assert known_client.post("/api/deals/999/move", json={"stage": "new"}).status_code == 404
    assert known_client.post("/api/deals/1/move", json={"stage": "nope"}).status_code == 422
