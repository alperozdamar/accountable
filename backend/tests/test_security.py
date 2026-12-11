import pytest
from fastapi.testclient import TestClient

from backend.main import create_app

ROUTES = [
    ("get", "/api/health", None),
    ("get", "/api/organizations", None),
    ("get", "/api/contacts", None),
    ("get", "/api/deals", None),
    ("get", "/api/activities", None),
    ("get", "/api/pipeline", None),
    ("get", "/api/dashboard", None),
    ("post", "/api/organizations", {"name": "Cors Check"}),
]


@pytest.mark.parametrize("method,path,body", ROUTES)
def test_no_cors_headers(known_client, method, path, body):
    headers = {"Origin": "https://evil.example"}
    r = getattr(known_client, method)(path, headers=headers, **({"json": body} if body else {}))
    assert r.status_code < 400
    assert not any(h.lower().startswith("access-control-") for h in r.headers)
    pre = known_client.options(path, headers={**headers, "Access-Control-Request-Method": "POST"})
    assert "access-control-allow-origin" not in {h.lower() for h in pre.headers}


def test_reset_route_is_404_without_the_flag(known_client):
    r = known_client.post("/api/test/reset")
    assert r.status_code == 404
    assert len(known_client.get("/api/organizations").json()) == 3


def test_reset_route_works_with_the_flag(db_file, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_RESET", "1")
    with TestClient(create_app(db_file, seed_if_empty=False)) as c:
        assert c.get("/api/organizations").json() == []
        r = c.post("/api/test/reset")
        assert r.status_code == 200
        assert len(c.get("/api/organizations").json()) == 20


UNKNOWN = [
    ("get", "/api/organizations/{id}", None),
    ("put", "/api/organizations/{id}", {"name": "X"}),
    ("delete", "/api/organizations/{id}", None),
    ("get", "/api/organizations/{id}/delete-impact", None),
    ("get", "/api/contacts/{id}", None),
    ("put", "/api/contacts/{id}", {"first_name": "A", "last_name": "B", "organization_id": 1}),
    ("delete", "/api/contacts/{id}", None),
    ("get", "/api/contacts/{id}/delete-impact", None),
    ("get", "/api/deals/{id}", None),
    ("put", "/api/deals/{id}", {"name": "D", "value": 1, "close_date": "2027-01-01"}),
    ("delete", "/api/deals/{id}", None),
    ("get", "/api/deals/{id}/delete-impact", None),
    ("post", "/api/deals/{id}/move", {"stage": "won"}),
    ("put", "/api/activities/{id}", {"type": "note", "description": "x", "contact_id": 1}),
    ("delete", "/api/activities/{id}", None),
    ("post", "/api/activities/{id}/done", {"done": True}),
]


@pytest.mark.parametrize("record_id", ["999", "0", "-1", "abc", "1.5", "99999999999999999999999"])
@pytest.mark.parametrize("method,path,body", UNKNOWN)
def test_unknown_ids_get_4xx_never_500(known_client, method, path, body, record_id):
    url = path.format(id=record_id)
    kwargs = {"json": body} if body is not None else {}
    r = known_client.request(method.upper(), url, **kwargs)
    assert 400 <= r.status_code < 500, (url, r.status_code, r.text)
    assert isinstance(r.json()["detail"], str)


def test_unknown_route_and_method(known_client):
    r = known_client.get("/api/nothing-here")
    assert r.status_code == 404 and r.json()["detail"] == "Not found."
    r = known_client.patch("/api/organizations")
    assert r.status_code == 405


def test_text_is_stored_as_given_not_interpreted(known_client):
    script = '<script>alert("x")</script>'
    org = known_client.post("/api/organizations", json={"name": script, "notes": "<b>bold</b>"}).json()
    assert known_client.get(f"/api/organizations/{org['id']}").json()["name"] == script


def test_only_requests_for_this_computer_are_answered(known_client):
    # DNS rebinding: a website points its own name at 127.0.0.1, so its requests carry its name.
    for host in ("attacker.example", "attacker.example:8000", "127.0.0.1.attacker.example"):
        r = known_client.get("/api/contacts", headers={"Host": host})
        assert r.status_code == 400, host
        assert "Ann" not in r.text
        r = known_client.post("/api/organizations", json={"name": "Rebound"}, headers={"Host": host})
        assert r.status_code == 400, host
    for host in ("127.0.0.1:8000", "localhost:5173", "127.0.0.1"):
        assert known_client.get("/api/contacts", headers={"Host": host}).status_code == 200, host
    assert "Rebound" not in [o["name"] for o in known_client.get("/api/organizations").json()]


def test_allowed_hosts_are_only_this_computer():
    from backend import main

    # The tests add "testserver" for TestClient; the real list is fixed in main.py.
    assert set(main.ALLOWED_HOSTS) - {"testserver"} == {"127.0.0.1", "localhost"}
