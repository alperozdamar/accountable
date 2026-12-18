from sqlalchemy import delete, insert, select

from backend import config
from backend.db import activities, contacts, deals, organizations


def _newest_id(conn, table):
    return conn.execute(select(table.c.id).order_by(table.c.id.desc())).scalars().first()


def test_deleted_ids_are_never_reused(engine):
    now = config.now()
    with engine.begin() as conn:
        org = conn.execute(
            insert(organizations).values(name="One", website="", industry="", notes="")
        ).inserted_primary_key[0]
        org2 = conn.execute(
            insert(organizations).values(name="Two", website="", industry="", notes="")
        ).inserted_primary_key[0]
        contact = conn.execute(
            insert(contacts).values(
                first_name="A", last_name="B", email="", phone="", job_title="", organization_id=org, status="lead"
            )
        ).inserted_primary_key[0]
        deal = conn.execute(
            insert(deals).values(
                name="D", stage="new", value=1, probability=10, close_date=config.today(), position=1000
            )
        ).inserted_primary_key[0]
        act = conn.execute(
            insert(activities).values(type="note", description="x", occurred_at=now)
        ).inserted_primary_key[0]

        old = {"organizations": org2, "contacts": contact, "deals": deal, "activities": act}
        conn.execute(delete(activities).where(activities.c.id == act))
        conn.execute(delete(deals).where(deals.c.id == deal))
        conn.execute(delete(contacts).where(contacts.c.id == contact))
        conn.execute(delete(organizations).where(organizations.c.id == org2))

        new = {
            "organizations": conn.execute(
                insert(organizations).values(name="Three", website="", industry="", notes="")
            ).inserted_primary_key[0],
            "contacts": conn.execute(
                insert(contacts).values(
                    first_name="C", last_name="D", email="", phone="", job_title="", organization_id=org, status="lead"
                )
            ).inserted_primary_key[0],
            "deals": conn.execute(
                insert(deals).values(
                    name="E", stage="new", value=1, probability=10, close_date=config.today(), position=1000
                )
            ).inserted_primary_key[0],
            "activities": conn.execute(
                insert(activities).values(type="note", description="y", occurred_at=now)
            ).inserted_primary_key[0],
        }
    for name, old_id in old.items():
        assert new[name] > old_id, name


def test_ids_not_reused_through_the_api(seeded_client):
    c = seeded_client
    newest = max(o["id"] for o in c.get("/api/organizations").json())
    created = c.post("/api/organizations", json={"name": "Temp Org"}).json()
    assert created["id"] == newest + 1
    assert c.delete(f"/api/organizations/{created['id']}").status_code == 204
    again = c.post("/api/organizations", json={"name": "Temp Org 2"}).json()
    assert again["id"] == created["id"] + 1
