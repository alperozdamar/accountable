import pytest
from sqlalchemy import select

from backend.db import activities, make_engine
from backend.tests.conftest import ANN, bearer, editable

BOB = "bob@example.com"

ORGANIZATION = {"name": "Newco"}
CONTACT = {"first_name": "Zed", "last_name": "Zane", "organization_id": 1}
DEAL = {"name": "Newco deal", "organization_id": 1, "value": 1000, "close_date": "2027-02-01"}
ACTIVITY = {"type": "note", "description": "Said hello", "contact_id": 1}

NEW_RECORDS = [
    ("organizations", ORGANIZATION),
    ("contacts", CONTACT),
    ("deals", DEAL),
    ("activities", ACTIVITY),
]


@pytest.mark.parametrize("path,body", NEW_RECORDS)
def test_a_new_record_stores_who_added_it(known_client, path, body):
    r = known_client.post(f"/api/{path}", json=body)
    assert r.status_code == 201
    record = r.json()
    assert record["created_by_email"] == ANN
    assert record["created_by_id"] == f"test-user:{ANN}"
    assert record["updated_by_email"] == ANN
    assert record["created_at"]


@pytest.mark.parametrize("path,body", NEW_RECORDS)
def test_a_body_that_names_a_user_is_refused(known_client, path, body):
    for column in ("created_by_email", "created_by_id", "updated_by_email", "updated_by_id"):
        r = known_client.post(f"/api/{path}", json={**body, column: "mallory@example.com"})
        assert r.status_code == 422, column
        assert column in r.json()["detail"]


def test_a_refused_body_changes_nothing(known_client):
    before = len(known_client.get("/api/organizations").json())
    known_client.post("/api/organizations", json={**ORGANIZATION, "created_by_email": "mallory@example.com"})
    assert len(known_client.get("/api/organizations").json()) == before


EDITS = {
    "organizations": {"name": "Newco Renamed"},
    "contacts": {**CONTACT, "first_name": "Zedd"},
    "deals": {**DEAL, "name": "Newco renamed"},
    "activities": {**ACTIVITY, "description": "Edited"},
}


@pytest.mark.parametrize("path,body", NEW_RECORDS)
def test_another_users_update_changes_only_the_updater(known_client, path, body):
    created = known_client.post(f"/api/{path}", json=body).json()
    r = known_client.put(f"/api/{path}/{created['id']}", json=EDITS[path], headers=bearer(BOB))
    assert r.status_code == 200
    record = r.json()
    assert record["created_by_email"] == ANN
    assert record["created_by_id"] == f"test-user:{ANN}"
    assert record["updated_by_email"] == BOB
    assert record["updated_by_id"] == f"test-user:{BOB}"


@pytest.mark.parametrize("path,body", NEW_RECORDS)
def test_an_update_that_echoes_a_user_is_refused(known_client, path, body):
    created = known_client.post(f"/api/{path}", json=body).json()
    r = known_client.put(f"/api/{path}/{created['id']}", json={**EDITS[path], "updated_by_id": "someone"})
    assert r.status_code == 422


def test_editing_a_sample_record_adds_the_editor_and_keeps_it_unattributed(known_client):
    r = known_client.put("/api/organizations/1", json={"name": "Acme Corp 2"}, headers=bearer(BOB))
    assert r.json()["created_by_email"] is None
    assert r.json()["updated_by_email"] == BOB


def test_a_record_read_back_shows_who_added_it(known_client):
    created = known_client.post("/api/organizations", json=ORGANIZATION).json()
    read = known_client.get(f"/api/organizations/{created['id']}").json()
    assert read["created_by_email"] == ANN
    listed = {o["id"]: o for o in known_client.get("/api/organizations").json()}
    assert listed[created["id"]]["created_by_email"] == ANN
    assert listed[1]["created_by_email"] is None


def test_the_timeline_names_who_added_each_entry(known_client):
    known_client.post("/api/activities", json={**ACTIVITY, "contact_id": 2})
    timeline = known_client.get("/api/contacts/2").json()["timeline"]
    assert ANN in {entry["created_by_email"] for entry in timeline}


def test_a_stage_move_names_the_user_who_moved_the_deal(known_client):
    known_client.post("/api/deals/1/move", json={"stage": "qualified"}, headers=bearer(BOB))
    moves = [a for a in known_client.get("/api/deals/1").json()["timeline"] if a["type"] == "stage_change"]
    assert [m["created_by_email"] for m in moves] == [BOB]
    assert known_client.get("/api/deals/1").json()["updated_by_email"] == BOB


def test_a_stage_change_in_the_form_names_the_user(known_client):
    d = editable(known_client.get("/api/deals/1").json())
    known_client.put("/api/deals/1", json={**d, "stage": "proposal"}, headers=bearer(BOB))
    moves = [a for a in known_client.get("/api/deals/1").json()["timeline"] if a["type"] == "stage_change"]
    assert [m["created_by_email"] for m in moves] == [BOB]


def test_marking_a_follow_up_done_stamps_the_user(known_client):
    r = known_client.post("/api/activities/1/done", json={"done": True}, headers=bearer(BOB))
    assert r.json()["updated_by_email"] == BOB
    assert r.json()["created_by_email"] is None


def test_the_user_is_stored_in_the_database(known_client, db_file):
    known_client.post("/api/activities", json=ACTIVITY)
    with make_engine(db_file).connect() as conn:
        row = conn.execute(select(activities).order_by(activities.c.id.desc()).limit(1)).mappings().one()
    assert (row["created_by_email"], row["updated_by_email"]) == (ANN, ANN)
