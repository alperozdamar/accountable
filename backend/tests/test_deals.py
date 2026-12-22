from backend.tests.conftest import editable


def _deal(**over):
    body = {
        "name": "Acme — 50 seats",
        "organization_id": 1,
        "contact_id": 1,
        "stage": "new",
        "value": 12000,
        "close_date": "2027-02-01",
    }
    body.update(over)
    return body


def _stage_changes(client, deal_id):
    return [a for a in client.get(f"/api/deals/{deal_id}").json()["timeline"] if a["type"] == "stage_change"]


def test_add_takes_usual_probability_and_no_stage_change(known_client):
    r = known_client.post("/api/deals", json=_deal(stage="proposal"))
    assert r.status_code == 201
    d = r.json()
    assert d["probability"] == 50 and d["expected_revenue"] == 6000 and d["late"] is False
    assert d["organization_name"] == "Acme Corp" and d["contact_name"] == "Ann Able"
    assert _stage_changes(known_client, d["id"]) == []


def test_new_deal_goes_to_top_of_column(known_client):
    d = known_client.post("/api/deals", json=_deal(stage="proposal")).json()
    column = next(c for c in known_client.get("/api/pipeline").json()["columns"] if c["stage"] == "proposal")
    assert column["deals"][0]["id"] == d["id"]


def test_list_and_stage_filter(known_client):
    assert len(known_client.get("/api/deals").json()) == 9
    assert {d["name"] for d in known_client.get("/api/deals?stage=won").json()} == {
        "Acme won Dec",
        "Beta won Oct",
        "Old won",
        "Summer won",
    }


def test_late_flag(known_client):
    rows = {d["id"]: d for d in known_client.get("/api/deals").json()}
    assert rows[2]["late"] is True
    assert rows[1]["late"] is False
    assert rows[7]["late"] is False  # closed deals are never late


def test_value_and_date_checks(known_client):
    for bad in (
        {"value": -1},
        {"value": 1.5},
        {"value": 1_000_000_001},
        {"probability": 101},
        {"probability": -5},
        {"close_date": "not a date"},
        {"name": ""},
        {"stage": "maybe"},
    ):
        r = known_client.post("/api/deals", json=_deal(**bad))
        assert r.status_code == 422, bad
        assert r.json()["detail"]
    body = _deal()
    body.pop("close_date")
    assert known_client.post("/api/deals", json=body).status_code == 422
    body = _deal()
    body.pop("value")
    assert known_client.post("/api/deals", json=body).status_code == 422
    assert known_client.post("/api/deals", json=_deal(value=0)).status_code == 201


def test_contact_must_be_at_organization(known_client):
    r = known_client.post("/api/deals", json=_deal(organization_id=2, contact_id=1))
    assert r.status_code == 422 and "contact" in r.json()["detail"]
    assert known_client.post("/api/deals", json=_deal(organization_id=None, contact_id=None)).status_code == 201


def test_stage_change_in_form_takes_usual_probability(known_client):
    d = known_client.get("/api/deals/1").json()
    r = known_client.put("/api/deals/1", json={**editable(d), "stage": "qualified"})
    assert r.json()["probability"] == 25
    changes = _stage_changes(known_client, 1)
    assert len(changes) == 1
    assert changes[0]["description"] == "Moved from New to Qualified"
    assert changes[0]["from_stage"] == "new" and changes[0]["to_stage"] == "qualified"


def test_stage_change_with_new_probability_keeps_it(known_client):
    d = known_client.get("/api/deals/1").json()
    r = known_client.put("/api/deals/1", json={**editable(d), "stage": "proposal", "probability": 40})
    assert r.json()["probability"] == 40 and r.json()["stage"] == "proposal"


def test_hand_set_probability_kept_until_stage_changes(known_client):
    d = known_client.get("/api/deals/1").json()
    d = known_client.put("/api/deals/1", json={**editable(d), "probability": 33}).json()
    assert d["probability"] == 33
    d = known_client.put("/api/deals/1", json={**editable(d), "name": "Renamed"}).json()
    assert d["probability"] == 33
    assert _stage_changes(known_client, 1) == []
    d = known_client.put("/api/deals/1", json={**editable(d), "stage": "negotiation"}).json()
    assert d["probability"] == 75


def test_won_and_lost_set_today(known_client, fixed_today):
    d = known_client.get("/api/deals/3").json()
    won = known_client.put("/api/deals/3", json={**editable(d), "stage": "won"}).json()
    assert won["close_date"] == fixed_today.isoformat() and won["probability"] == 100
    d = known_client.get("/api/deals/1").json()
    lost = known_client.put("/api/deals/1", json={**editable(d), "stage": "lost"}).json()
    assert lost["close_date"] == fixed_today.isoformat() and lost["probability"] == 0


def test_close_date_editable_after_won(known_client):
    d = known_client.get("/api/deals/4").json()
    r = known_client.put("/api/deals/4", json={**editable(d), "close_date": "2026-12-01"}).json()
    assert r["close_date"] == "2026-12-01" and r["stage"] == "won"


def test_leaving_won_keeps_the_date(known_client):
    d = known_client.get("/api/deals/5").json()
    r = known_client.put("/api/deals/5", json={**editable(d), "stage": "negotiation"}).json()
    assert r["close_date"] == "2026-10-15" and r["probability"] == 75 and r["late"] is True


def test_delete_keeps_activities(known_client):
    impact = known_client.get("/api/deals/4/delete-impact").json()
    assert impact["activities"] == 1
    assert known_client.delete("/api/deals/4").status_code == 204
    assert known_client.get("/api/deals/4").status_code == 404
    acts = {a["id"]: a for a in known_client.get("/api/activities").json()}
    assert acts[7]["deal_id"] is None
    assert acts[7]["deal_name"] == "Acme won Dec" and acts[7]["deal_deleted"] is True
    assert acts[7]["contact_id"] == 1


def test_read_includes_timeline_newest_first(known_client):
    d = known_client.get("/api/deals/1").json()
    known_client.post("/api/activities", json={"type": "note", "description": "Later", "deal_id": 1})
    timeline = known_client.get("/api/deals/1").json()["timeline"]
    assert [a["description"] for a in timeline] == ["Later", "Overdue call"]
    assert d["organization_name"] == "Acme Corp"
