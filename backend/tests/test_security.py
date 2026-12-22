import pytest
from fastapi.testclient import TestClient

from backend.config import Settings
from backend.main import create_app
from backend.tests.conftest import bearer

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


def test_reset_route_works_with_the_flag(db_file, test_auth, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_RESET", "1")
    with TestClient(create_app(db_file, seed_if_empty=False), headers=bearer()) as c:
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


def test_a_render_hostname_is_answered_when_set_and_others_still_are_not(db_file):
    settings = Settings(allowed_host="accountable.onrender.com")
    with TestClient(create_app(db_file, seed_if_empty=False, settings=settings)) as c:
        assert c.get("/api/health", headers={"Host": "accountable.onrender.com"}).status_code == 200
        assert c.get("/api/health", headers={"Host": "Accountable.onrender.com:443"}).status_code == 200
        assert c.get("/api/health", headers={"Host": "localhost:8000"}).status_code == 200
        for host in ("attacker.example", "accountable.onrender.com.attacker.example", "other.onrender.com"):
            assert c.get("/api/health", headers={"Host": host}).status_code == 400, host


def test_a_missing_host_header_is_refused(db_file):
    with TestClient(create_app(db_file, seed_if_empty=False, settings=Settings())) as c:
        assert c.get("/api/health", headers={"Host": ""}).status_code == 400


@pytest.fixture
def built_client(db_file, tmp_path):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<!doctype html><title>Accountable</title>")
    (dist / "assets" / "app.js").write_text("console.log('app')")
    (tmp_path / "secret.txt").write_text("not for the web")
    app = create_app(db_file, seed_if_empty=False, settings=Settings(frontend_dist=dist))
    with TestClient(app) as c:
        yield c


@pytest.mark.parametrize("path", ["/", "/deals/3", "/organizations", "/no/such/page"])
def test_the_built_frontend_is_served_for_every_page(built_client, path):
    r = built_client.get(path)
    assert r.status_code == 200
    assert "<title>Accountable</title>" in r.text


def test_built_files_are_served_as_they_are(built_client):
    r = built_client.get("/assets/app.js")
    assert r.status_code == 200
    assert r.text == "console.log('app')"


def test_unknown_api_paths_are_a_json_404_not_the_frontend(built_client):
    for path in ("/api/nothing", "/api/nothing/at/all", "/api"):
        r = built_client.get(path)
        assert r.status_code == 404, path
        assert r.json() == {"detail": "Not found."}


def test_files_outside_the_build_are_never_served(built_client):
    r = built_client.get("/..%2fsecret.txt")
    assert "not for the web" not in r.text
    r = built_client.get("/assets/../../secret.txt")
    assert "not for the web" not in r.text


def test_without_a_build_every_page_is_a_404(db_file, tmp_path):
    settings = Settings(frontend_dist=tmp_path / "missing")
    with TestClient(create_app(db_file, seed_if_empty=False, settings=settings)) as c:
        assert c.get("/deals/3").status_code == 404


def test_the_frontend_is_not_a_way_around_the_sign_in(built_client):
    assert built_client.get("/api/organizations").status_code == 401
