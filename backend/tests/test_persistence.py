import os
import subprocess
import sys

from fastapi.testclient import TestClient

from backend.config import ROOT
from backend.main import create_app
from backend.tests.conftest import bearer


def test_change_survives_a_restart(db_file, test_auth):
    with TestClient(create_app(db_file), headers=bearer()) as first:
        org = first.post("/api/organizations", json={"name": "Survivor Inc"}).json()
        deal = first.get("/api/deals").json()[0]
        first.post(f"/api/deals/{deal['id']}/move", json={"stage": "won"})
    # A fresh app on the same file, as after restarting `npm run dev`.
    with TestClient(create_app(db_file), headers=bearer()) as second:
        assert second.get(f"/api/organizations/{org['id']}").json()["name"] == "Survivor Inc"
        assert second.get(f"/api/deals/{deal['id']}").json()["stage"] == "won"
        # Not reseeded: the database already had data.
        assert len(second.get("/api/organizations").json()) == 21


def test_seed_command_brings_back_the_sample_data(db_file, test_auth):
    with TestClient(create_app(db_file), headers=bearer()) as c:
        org = c.post("/api/organizations", json={"name": "Temporary"}).json()
        c.delete("/api/deals/1")
    env = {**os.environ, "ACCOUNTABLE_DB": str(db_file)}
    result = subprocess.run(
        [sys.executable, "-m", "backend.seed"],
        cwd=ROOT,
        env=env,
        capture_output=True,
        text=True,
        timeout=60,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    assert "Sample data loaded" in result.stdout
    with TestClient(create_app(db_file), headers=bearer()) as c:
        names = [o["name"] for o in c.get("/api/organizations").json()]
        assert "Temporary" not in names and len(names) == 20
        assert c.get("/api/deals/1").status_code == 200
        assert len(c.get("/api/activities").json()) == 150
        assert org["id"] == 21


def test_restart_never_reseeds_over_deals_without_organizations(db_file, test_auth):
    # Deals and activities can outlive every organization (R14). A restart must keep them.
    with TestClient(create_app(db_file, seed_if_empty=False), headers=bearer()) as first:
        deal = first.post(
            "/api/deals", json={"name": "My real deal", "stage": "new", "value": 1000, "close_date": "2027-01-15"}
        ).json()
    with TestClient(create_app(db_file), headers=bearer()) as second:
        assert [d["name"] for d in second.get("/api/deals").json()] == ["My real deal"]
        assert second.get(f"/api/deals/{deal['id']}").status_code == 200
        assert second.get("/api/organizations").json() == []
