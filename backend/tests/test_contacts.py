from sqlalchemy import select

from backend.db import activities, deals, make_engine
from backend.tests.conftest import editable


def _new(**over):
    body = {
        "first_name": "Dana",
        "last_name": "Diaz",
        "email": "dana@acme.test",
        "phone": "+1 555 0100",
        "job_title": "VP Operations",
        "organization_id": 1,
    }
    body.update(over)
    return body


def test_add_starts_as_lead_and_lists(known_client):
    r = known_client.post("/api/contacts", json=_new())
    assert r.status_code == 201
    c = r.json()
    assert c["status"] == "lead" and c["organization_name"] == "Acme Corp"
    assert any(x["id"] == c["id"] for x in known_client.get("/api/contacts").json())


def test_filter_by_status(known_client):
    assert [c["first_name"] for c in known_client.get("/api/contacts?status=lead").json()] == ["Bob"]
    assert [c["first_name"] for c in known_client.get("/api/contacts?status=customer").json()] == ["Ann"]
    assert [c["first_name"] for c in known_client.get("/api/contacts?status=qualified").json()] == ["Cat"]
    assert len(known_client.get("/api/contacts").json()) == 3
    assert known_client.get("/api/contacts?status=vip").status_code == 422


def test_edit(known_client):
    c = known_client.get("/api/contacts/2").json()
    r = known_client.put("/api/contacts/2", json={**editable(c), "status": "qualified", "organization_id": 2})
    assert r.status_code == 200
    assert r.json()["status"] == "qualified" and r.json()["organization_name"] == "Beta Health"


def test_required_fields(known_client):
    for field in ("first_name", "last_name", "organization_id"):
        body = _new()
        body.pop(field)
        r = known_client.post("/api/contacts", json=body)
        assert r.status_code == 422 and field in r.json()["detail"]
    r = known_client.post("/api/contacts", json=_new(organization_id=999))
    assert r.status_code == 422 and "organization" in r.json()["detail"]
    r = known_client.post("/api/contacts", json=_new(email="not-an-email"))
    assert r.status_code == 422 and "email" in r.json()["detail"]
    r = known_client.post("/api/contacts", json=_new(status="vip"))
    assert r.status_code == 422 and "status" in r.json()["detail"]


def test_read_includes_organization_deals_and_timeline(known_client):
    c = known_client.get("/api/contacts/1").json()
    assert c["organization_name"] == "Acme Corp"
    assert {d["name"] for d in c["deals"]} == {"Acme new", "Acme won Dec"}
    times = [a["occurred_at"] for a in c["timeline"]]
    assert times == sorted(times, reverse=True) and len(times) == 3


def test_delete_keeps_deals_and_activities(known_client, db_file):
    impact = known_client.get("/api/contacts/1/delete-impact").json()
    assert impact["deals"] == 2 and impact["activities"] == 3 and impact["can_delete"]
    assert known_client.delete("/api/contacts/1").status_code == 204
    assert known_client.get("/api/contacts/1").status_code == 404
    engine = make_engine(db_file)
    with engine.connect() as conn:
        assert conn.execute(select(deals.c.contact_id).where(deals.c.id.in_([1, 4]))).scalars().all() == [None, None]
        rows = conn.execute(select(activities.c.contact_id).where(activities.c.id.in_([1, 3, 7]))).scalars().all()
        assert rows == [None, None, None]
    engine.dispose()
    assert known_client.get("/api/deals/1").json()["contact_id"] is None


def test_moving_a_contact_keeps_their_old_deals_editable(known_client):
    # Ann (contact 1) works at Acme and is the main contact on Acme's deals 1 and 4.
    ann = known_client.get("/api/contacts/1").json()
    body = {k: ann[k] for k in ("first_name", "last_name", "email", "phone", "job_title", "status")}
    r = known_client.put("/api/contacts/1", json={**body, "organization_id": 2})
    assert r.status_code == 200
    for deal_id in (1, 4):
        deal = known_client.get(f"/api/deals/{deal_id}").json()
        assert deal["contact_id"] is None and deal["organization_id"] == 1
    # Editing such a deal works again.
    deal = known_client.get("/api/deals/1").json()
    edit = {k: deal[k] for k in ("name", "organization_id", "contact_id", "stage", "probability", "close_date")}
    r = known_client.put("/api/deals/1", json={**edit, "value": 12345})
    assert r.status_code == 200 and r.json()["value"] == 12345
    # Her history stays hers.
    ids = [a["id"] for a in known_client.get("/api/contacts/1").json()["timeline"]]
    assert ids == [a["id"] for a in ann["timeline"]]


def test_editing_a_contact_in_place_keeps_their_deals(known_client):
    ann = known_client.get("/api/contacts/1").json()
    body = {k: ann[k] for k in ("first_name", "last_name", "email", "phone", "job_title", "status")}
    known_client.put("/api/contacts/1", json={**body, "job_title": "CEO", "organization_id": 1})
    assert known_client.get("/api/deals/1").json()["contact_id"] == 1
