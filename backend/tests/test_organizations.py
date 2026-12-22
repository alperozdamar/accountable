from sqlalchemy import select

from backend.db import deals, make_engine
from backend.tests.conftest import editable


def test_add_read_list_edit(client):
    r = client.post(
        "/api/organizations",
        json={"name": "  Acme  ", "website": "https://acme.test", "industry": "Software", "notes": "Hello"},
    )
    assert r.status_code == 201
    org = r.json()
    assert org["name"] == "Acme"
    assert org["contact_count"] == 0 and org["open_deal_count"] == 0 and org["open_value"] == 0

    got = client.get(f"/api/organizations/{org['id']}").json()
    assert got["name"] == "Acme" and got["contacts"] == [] and got["deals"] == []

    r = client.put(f"/api/organizations/{org['id']}", json={"name": "Acme Ltd", "industry": "Retail"})
    assert r.status_code == 200
    assert r.json()["name"] == "Acme Ltd" and r.json()["industry"] == "Retail" and r.json()["website"] == ""
    assert [o["name"] for o in client.get("/api/organizations").json()] == ["Acme Ltd"]


def test_list_with_counts(known_client):
    rows = {o["name"]: o for o in known_client.get("/api/organizations").json()}
    assert (
        rows["Acme Corp"]["contact_count"],
        rows["Acme Corp"]["open_deal_count"],
        rows["Acme Corp"]["open_value"],
    ) == (2, 2, 30000)
    assert (
        rows["Beta Health"]["contact_count"],
        rows["Beta Health"]["open_deal_count"],
        rows["Beta Health"]["open_value"],
    ) == (1, 1, 40000)
    assert (rows["Gamma Empty"]["contact_count"], rows["Gamma Empty"]["open_deal_count"]) == (0, 0)


def test_read_includes_contacts_and_deals(known_client):
    org = known_client.get("/api/organizations/1").json()
    assert {c["first_name"] for c in org["contacts"]} == {"Ann", "Bob"}
    assert {d["name"] for d in org["deals"]} == {"Acme new", "Acme proposal", "Acme won Dec", "Acme lost Nov"}


def test_name_required(client):
    r = client.post("/api/organizations", json={"name": "   "})
    assert r.status_code == 422
    assert "name" in r.json()["detail"]
    assert client.post("/api/organizations", json={}).status_code == 422


def test_name_unique_ignoring_case(known_client):
    r = known_client.post("/api/organizations", json={"name": "ACME corp"})
    assert r.status_code == 409
    assert "already exists" in r.json()["detail"]
    r = known_client.put("/api/organizations/2", json={"name": "acme CORP"})
    assert r.status_code == 409
    # Renaming to its own name in a different case is fine.
    assert known_client.put("/api/organizations/1", json={"name": "ACME CORP"}).status_code == 200


def test_unknown_industry_refused(client):
    r = client.post("/api/organizations", json={"name": "X", "industry": "Space mining"})
    assert r.status_code == 422 and "industry" in r.json()["detail"]


def test_delete_with_contacts_refused_and_changes_nothing(known_client):
    impact = known_client.get("/api/organizations/1/delete-impact").json()
    assert impact["can_delete"] is False and impact["contacts"] == 2
    assert "2 contacts" in impact["message"] and "Move them" in impact["message"]
    r = known_client.delete("/api/organizations/1")
    assert r.status_code == 409
    assert "2 contacts" in r.json()["detail"]
    assert known_client.get("/api/organizations/1").status_code == 200
    assert len(known_client.get("/api/organizations/1").json()["contacts"]) == 2


def test_delete_without_contacts_keeps_deals(known_client, db_file):
    # Move Beta's only contact away, then delete Beta: its deals stay, with no organization.
    contact = known_client.get("/api/contacts/3").json()
    known_client.put("/api/contacts/3", json={**editable(contact), "organization_id": 3})
    impact = known_client.get("/api/organizations/2/delete-impact").json()
    assert impact == {"can_delete": True, "contacts": 0, "deals": 3, "message": None}
    assert known_client.delete("/api/organizations/2").status_code == 204
    assert known_client.get("/api/organizations/2").status_code == 404
    kept = {d["id"]: d for d in known_client.get("/api/deals").json()}
    for deal_id in (3, 5, 9):
        assert kept[deal_id]["organization_id"] is None
    # Checked in the database itself, not just through the API.
    engine = make_engine(db_file)
    with engine.connect() as conn:
        assert conn.execute(select(deals.c.organization_id).where(deals.c.id == 3)).scalar_one() is None
    engine.dispose()


def test_unknown_id_404(client):
    for method, path in [
        ("get", "/api/organizations/99"),
        ("delete", "/api/organizations/99"),
        ("get", "/api/organizations/99/delete-impact"),
    ]:
        r = getattr(client, method)(path)
        assert r.status_code == 404 and r.json()["detail"]
    assert client.put("/api/organizations/99", json={"name": "X"}).status_code == 404


def test_duplicate_names_are_refused_with_any_letters(client):
    assert client.post("/api/organizations", json={"name": "ÜNITED Ärzte"}).status_code == 201
    for name in ("Ünited ärzte", "ünited ÄRZTE", "united ärzte".replace("u", "Ü", 1)):
        r = client.post("/api/organizations", json={"name": name})
        assert r.status_code == 409, name
        assert r.json()["detail"] == f"An organization named {name} already exists."
    other = client.post("/api/organizations", json={"name": "Zeta"}).json()
    r = client.put(f"/api/organizations/{other['id']}", json={"name": "ünited ärzte"})
    assert r.status_code == 409


def test_a_duplicate_that_slips_past_the_check_is_still_a_409(client, monkeypatch):
    # As when two saves of the same name arrive at once: the unique index decides.
    from backend.routers import organizations as router

    client.post("/api/organizations", json={"name": "Acme"})
    monkeypatch.setattr(router, "_check_unique", lambda *a, **k: None)
    r = client.post("/api/organizations", json={"name": "ACME"})
    assert r.status_code == 409
    assert r.json()["detail"] == "An organization named ACME already exists."
    assert len(client.get("/api/organizations").json()) == 1
