import re
import time

import jwt
import pytest
from cryptography.hazmat.primitives.asymmetric import ec
from fastapi.testclient import TestClient

from backend.config import Settings
from backend.main import create_app
from backend.tests.conftest import bearer

SUPABASE_URL = "https://abc.supabase.co"
SIGN_IN_REQUIRED = {"detail": "Sign in to continue"}
USER_ID = "7c1d6c1e-3f0a-4a52-9d52-2f6b3f5e0a11"


@pytest.fixture(scope="session")
def signing_key():
    # One key for the whole run: generating one is the slow part.
    return ec.generate_private_key(ec.SECP256R1())


@pytest.fixture(scope="session")
def other_key():
    return ec.generate_private_key(ec.SECP256R1())


def token(key, **changes) -> str:
    claims = {
        "sub": USER_ID,
        "email": "ann@example.com",
        "aud": "authenticated",
        "iss": f"{SUPABASE_URL}/auth/v1",
        "exp": int(time.time()) + 3600,
        **changes,
    }
    claims = {k: v for k, v in claims.items() if v is not None}
    return jwt.encode(claims, key, algorithm="ES256")


def with_token(value: str) -> dict[str, str]:
    return {"Authorization": f"Bearer {value}"}


@pytest.fixture
def supabase_client(db_file, signing_key):
    """An app that checks Supabase-style tokens against our own key, with no test-only sign-in."""
    app = create_app(
        db_file,
        seed_if_empty=False,
        settings=Settings(supabase_url=SUPABASE_URL),
        find_signing_key=lambda _token: signing_key.public_key(),
    )
    with TestClient(app) as c:
        yield c


def test_a_valid_token_gives_the_users_id_and_email(supabase_client, signing_key):
    headers = with_token(token(signing_key))
    created = supabase_client.post("/api/organizations", json={"name": "Acme"}, headers=headers)
    assert created.status_code == 201
    assert created.json()["created_by_id"] == USER_ID
    assert created.json()["created_by_email"] == "ann@example.com"


def test_no_header_is_401(supabase_client):
    r = supabase_client.get("/api/organizations")
    assert r.status_code == 401
    assert r.json() == SIGN_IN_REQUIRED


@pytest.mark.parametrize("header", ["Basic abc", "Bearer", "Bearer ", "abc", "Token abc"])
def test_a_wrong_scheme_or_empty_token_is_401(supabase_client, header):
    r = supabase_client.get("/api/organizations", headers={"Authorization": header})
    assert r.status_code == 401
    assert r.json() == SIGN_IN_REQUIRED


def test_the_scheme_is_not_case_sensitive(supabase_client, signing_key):
    r = supabase_client.get("/api/organizations", headers={"Authorization": f"bearer {token(signing_key)}"})
    assert r.status_code == 200


def test_garbage_is_401(supabase_client):
    r = supabase_client.get("/api/organizations", headers=with_token("not.a.token"))
    assert r.status_code == 401
    assert r.json() == SIGN_IN_REQUIRED


@pytest.mark.parametrize(
    "changes",
    [
        {"exp": int(time.time()) - 60},
        {"aud": "someone-else"},
        {"iss": "https://evil.example/auth/v1"},
        {"email": None},
        {"email": ""},
        {"sub": None},
        {"exp": None},
    ],
    ids=["expired", "wrong-audience", "wrong-issuer", "no-email", "empty-email", "no-subject", "no-expiry"],
)
def test_a_bad_token_is_401(supabase_client, signing_key, changes):
    r = supabase_client.get("/api/organizations", headers=with_token(token(signing_key, **changes)))
    assert r.status_code == 401
    assert r.json() == SIGN_IN_REQUIRED


def test_a_token_with_the_wrong_signature_is_401(supabase_client, other_key):
    r = supabase_client.get("/api/organizations", headers=with_token(token(other_key)))
    assert r.status_code == 401
    assert r.json() == SIGN_IN_REQUIRED


def test_a_token_is_refused_when_no_supabase_address_is_set(db_file, signing_key):
    app = create_app(db_file, seed_if_empty=False, settings=Settings())
    with TestClient(app) as c:
        r = c.get("/api/organizations", headers=with_token(token(signing_key)))
    assert r.status_code == 401


def test_health_needs_no_token(supabase_client):
    r = supabase_client.get("/api/health")
    assert r.status_code == 200
    assert r.json() == {"status": "ok"}


def _api_routes(app):
    """Every (method, path) the app answers, however FastAPI nests its routers."""
    found = []
    for route in app.routes:
        flat = route.effective_route_contexts() if hasattr(route, "effective_route_contexts") else [route]
        found += [(m, r.path) for r in flat if hasattr(r, "methods") for m in sorted(r.methods - {"HEAD"})]
    return found


def test_every_other_route_needs_a_token(db_file, monkeypatch):
    monkeypatch.setenv("ACCOUNTABLE_TEST_RESET", "1")
    app = create_app(db_file, seed_if_empty=False, settings=Settings(supabase_url=SUPABASE_URL))
    routes = [(m, p) for m, p in _api_routes(app) if p != "/api/health"]
    assert len(routes) > 20, "the walk found too few routes"
    with TestClient(app) as c:
        for method, path in routes:
            url = re.sub(r"\{[^}]+\}", "1", path)  # a record id
            r = c.request(method, url, json={})
            assert r.status_code == 401, f"{method} {path} answered {r.status_code} with no token"


def test_the_test_sign_in_is_off_by_default(db_file):
    with TestClient(create_app(db_file, seed_if_empty=False)) as c:
        r = c.get("/api/organizations", headers=bearer())
    assert r.status_code == 401
    assert r.json() == SIGN_IN_REQUIRED


def test_the_test_sign_in_works_when_turned_on(client):
    assert client.get("/api/organizations").status_code == 200
    created = client.post("/api/organizations", json={"name": "Acme"})
    assert created.json()["created_by_email"] == "ann@example.com"


def test_the_test_sign_in_is_refused_with_a_database_url(db_file, test_auth, monkeypatch):
    monkeypatch.setenv("DATABASE_URL", "postgresql://db.example/accountable")
    with TestClient(create_app(db_file, seed_if_empty=False)) as c:
        r = c.get("/api/organizations", headers=bearer())
    assert r.status_code == 401


def test_the_test_sign_in_accepts_nothing_but_test_tokens(client):
    assert client.get("/api/organizations", headers={"Authorization": "Bearer test:"}).status_code == 401
    assert client.get("/api/organizations", headers={"Authorization": "Bearer ann@example.com"}).status_code == 401


def test_signed_out_client_is_refused(signed_out_client):
    assert signed_out_client.get("/api/organizations").status_code == 401
