def test_log_on_contact(known_client, fixed_today):
    r = known_client.post("/api/activities", json={"type": "call", "description": "Intro call",
                                                    "contact_id": 2, "follow_up_date": "2026-12-12"})
    assert r.status_code == 201
    a = r.json()
    assert a["contact_name"] == "Bob Baker" and a["deal_id"] is None
    assert a["occurred_at"].startswith(fixed_today.isoformat())  # defaults to now
    assert a["follow_up_done"] is False
    assert known_client.get("/api/contacts/2").json()["timeline"][0]["id"] == a["id"]


def test_log_on_deal_also_links_main_contact(known_client):
    a = known_client.post("/api/activities", json={"type": "email", "description": "Sent pricing",
                                                    "deal_id": 1}).json()
    assert a["deal_id"] == 1 and a["contact_id"] == 1 and a["deal_name"] == "Acme new"
    assert known_client.get("/api/deals/1").json()["timeline"][0]["id"] == a["id"]
    assert known_client.get("/api/contacts/1").json()["timeline"][0]["id"] == a["id"]


def test_log_on_deal_without_contact(known_client):
    a = known_client.post("/api/activities", json={"type": "note", "description": "x", "deal_id": 2}).json()
    assert a["contact_id"] is None and a["deal_id"] == 2


def test_description_and_type_checked(known_client):
    r = known_client.post("/api/activities", json={"type": "call", "description": "  ", "contact_id": 1})
    assert r.status_code == 422 and "description" in r.json()["detail"]
    r = known_client.post("/api/activities", json={"type": "stage_change", "description": "x", "contact_id": 1})
    assert r.status_code == 422 and "type" in r.json()["detail"]
    r = known_client.post("/api/activities", json={"type": "note", "description": "x"})
    assert r.status_code == 422
    r = known_client.post("/api/activities", json={"type": "note", "description": "x", "deal_id": 999})
    assert r.status_code == 422 and "deal" in r.json()["detail"]


def test_edit_and_delete(known_client):
    r = known_client.put("/api/activities/4", json={"type": "email", "description": "Changed", "contact_id": 2,
                                                     "occurred_at": "2026-12-08T09:30:00",
                                                     "follow_up_date": "2026-12-15"})
    assert r.status_code == 200
    assert r.json()["description"] == "Changed" and r.json()["type"] == "email"
    assert r.json()["occurred_at"] == "2026-12-08T09:30:00" and r.json()["follow_up_date"] == "2026-12-15"
    assert known_client.delete("/api/activities/4").status_code == 204
    assert all(a["id"] != 4 for a in known_client.get("/api/activities").json())
    assert known_client.delete("/api/activities/4").status_code == 404


def test_mark_done_and_undone(known_client):
    r = known_client.post("/api/activities/1/done", json={"done": True})
    assert r.status_code == 200 and r.json()["follow_up_done"] is True
    r = known_client.post("/api/activities/1/done", json={"done": False})
    assert r.json()["follow_up_done"] is False
    assert known_client.post("/api/activities/7/done", json={"done": True}).status_code == 409


def test_stage_changes_refuse_edit_and_delete(known_client):
    r = known_client.put("/api/activities/7", json={"type": "note", "description": "hack", "deal_id": 4})
    assert r.status_code == 409 and "Stage changes" in r.json()["detail"]
    assert known_client.delete("/api/activities/7").status_code == 409
    assert any(a["id"] == 7 for a in known_client.get("/api/activities").json())


def test_timelines_newest_first(known_client):
    for i in range(3):
        known_client.post("/api/activities", json={"type": "note", "description": f"n{i}", "contact_id": 1,
                                                    "occurred_at": f"2026-12-0{i + 2}T09:00:00"})
    times = [a["occurred_at"] for a in known_client.get("/api/contacts/1").json()["timeline"]]
    assert times == sorted(times, reverse=True)
    times = [a["occurred_at"] for a in known_client.get("/api/activities").json()]
    assert times == sorted(times, reverse=True)


def test_organization_comes_from_deal_then_contact(known_client):
    def log(**links):
        return known_client.post("/api/activities", json={"type": "note", "description": "x", **links}).json()

    on_contact = log(contact_id=3)  # Cat Cole at Beta Health
    assert (on_contact["organization_id"], on_contact["organization_name"]) == (2, "Beta Health")
    on_deal = log(deal_id=2)  # Acme proposal, no contact
    assert on_deal["organization_name"] == "Acme Corp"
    both = log(deal_id=1, contact_id=3)  # an Acme deal, with someone from Beta Health
    assert both["organization_name"] == "Acme Corp"
    # Shown in the dashboard's lists too.
    recent = known_client.get("/api/dashboard").json()["recent_activity"][0]
    assert recent["organization_name"] == "Acme Corp"
