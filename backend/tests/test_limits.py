import pytest

LIMITS = [
    ("/api/organizations", {"name": "Org"}, "name", 200),
    ("/api/organizations", {"name": "Org"}, "website", 2000),
    ("/api/organizations", {"name": "Org"}, "notes", 10_000),
    ("/api/contacts", {"first_name": "A", "last_name": "B", "organization_id": 1}, "first_name", 200),
    ("/api/contacts", {"first_name": "A", "last_name": "B", "organization_id": 1}, "last_name", 200),
    ("/api/contacts", {"first_name": "A", "last_name": "B", "organization_id": 1}, "job_title", 200),
    ("/api/contacts", {"first_name": "A", "last_name": "B", "organization_id": 1}, "phone", 50),
    ("/api/deals", {"name": "D", "value": 1, "close_date": "2027-01-01"}, "name", 200),
    ("/api/activities", {"type": "note", "description": "x", "contact_id": 1}, "description", 10_000),
]


@pytest.mark.parametrize("path,body,field,limit", LIMITS)
def test_text_over_maximum_refused_naming_field(known_client, path, body, field, limit):
    ok = known_client.post(path, json={**body, field: "a" * limit, **({"name": "x" * limit} if field == "name" else {})})
    assert ok.status_code == 201, ok.json()
    r = known_client.post(path, json={**body, field: "a" * (limit + 1)})
    assert r.status_code == 422
    assert field in r.json()["detail"]


def test_email_over_maximum(known_client):
    email = "a" * 250 + "@x.io"
    r = known_client.post("/api/contacts", json={"first_name": "A", "last_name": "B", "organization_id": 1,
                                                 "email": email})
    assert r.status_code == 422 and "email" in r.json()["detail"]


def test_values_out_of_range(known_client):
    base = {"name": "D", "close_date": "2027-01-01"}
    assert known_client.post("/api/deals", json={**base, "value": 1_000_000_000}).status_code == 201
    for bad in (1_000_000_001, -1, 10**30):
        r = known_client.post("/api/deals", json={**base, "value": bad})
        assert r.status_code == 422 and "value" in r.json()["detail"]
    r = known_client.post("/api/deals", json={**base, "value": 1, "probability": 200})
    assert r.status_code == 422 and "probability" in r.json()["detail"]
    r = known_client.post("/api/deals", json={**base, "value": 1, "organization_id": 10**30})
    assert r.status_code == 422


def test_request_over_size_limit(known_client):
    r = known_client.post("/api/organizations", content=b'{"name": "' + b"a" * 100_000 + b'"}',
                          headers={"content-type": "application/json"})
    assert r.status_code == 413
    assert r.json()["detail"] == "The request is too large."


def test_malformed_json_gets_422(known_client):
    r = known_client.post("/api/organizations", content=b'{"name": ', headers={"content-type": "application/json"})
    assert r.status_code == 422
    assert "JSON" in r.json()["detail"]
    r = known_client.post("/api/organizations", content=b"[1, 2]", headers={"content-type": "application/json"})
    assert r.status_code == 422


def test_wrong_types_get_422(known_client):
    r = known_client.post("/api/deals", json={"name": ["x"], "value": "lots", "close_date": 5})
    assert r.status_code == 422
    assert r.json()["detail"]
