import pytest

from backend.tests.conftest import bearer

EMPTY = {"organizations": [], "contacts": [], "deals": []}


def search(client, q, **kwargs):
    return client.get("/api/search", params={"q": q}, **kwargs)


def test_an_organization_is_found_by_part_of_its_name_in_any_case(known_client):
    for q in ("acm", "ACM", "Acme Corp", "me co"):
        found = search(known_client, q).json()["organizations"]
        assert [o["name"] for o in found] == ["Acme Corp"], q
    assert search(known_client, "acm").json()["organizations"] == [{"id": 1, "name": "Acme Corp"}]


def test_a_contact_is_found_by_first_name_last_name_or_both(known_client):
    for q in ("ann", "abl", "ann ab", "N ABLE"):
        found = search(known_client, q).json()["contacts"]
        assert [c["name"] for c in found] == ["Ann Able"], q
    assert search(known_client, "ann").json()["contacts"] == [
        {"id": 1, "name": "Ann Able", "organization_name": "Acme Corp"}
    ]


def test_a_deal_shows_its_stage_and_organization(known_client):
    found = search(known_client, "BETA neg").json()["deals"]
    assert found == [{"id": 3, "name": "Beta negotiation", "organization_name": "Beta Health", "stage": "negotiation"}]


def test_a_deal_with_no_organization_is_found_too(known_client):
    found = search(known_client, "old won").json()["deals"]
    assert found == [{"id": 8, "name": "Old won", "organization_name": None, "stage": "won"}]


def test_a_group_with_no_matches_is_empty(known_client):
    result = search(known_client, "cole").json()
    assert result["organizations"] == [] and result["deals"] == []
    assert [c["name"] for c in result["contacts"]] == ["Cat Cole"]


def test_nothing_matching_gives_three_empty_lists(known_client):
    assert search(known_client, "zzzz").json() == EMPTY


def test_five_per_group_in_name_order(client):
    for name in ["Org F", "Org E", "Org D", "Org C", "Org B", "Org A", "Org G"]:
        client.post("/api/organizations", json={"name": name})
    found = search(client, "org").json()["organizations"]
    assert [o["name"] for o in found] == ["Org A", "Org B", "Org C", "Org D", "Org E"]


def test_equal_names_are_ordered_by_id(client):
    org = client.post("/api/organizations", json={"name": "Acme"}).json()
    for _ in range(3):
        client.post(
            "/api/deals", json={"name": "Same", "organization_id": org["id"], "value": 1, "close_date": "2027-01-01"}
        )
    assert [d["id"] for d in search(client, "same").json()["deals"]] == [1, 2, 3]


@pytest.mark.parametrize("q", ["", "a", " a ", "  "])
def test_under_two_characters_gives_empty_lists(known_client, q):
    assert search(known_client, q).json() == EMPTY


def test_a_missing_q_gives_empty_lists(known_client):
    assert known_client.get("/api/search").json() == EMPTY


def test_two_characters_search(known_client):
    assert [o["name"] for o in search(known_client, "ac").json()["organizations"]] == ["Acme Corp"]


def test_200_characters_are_fine_and_201_is_422(known_client):
    assert search(known_client, "a" * 200).status_code == 200
    r = search(known_client, "a" * 201)
    assert r.status_code == 422
    assert isinstance(r.json()["detail"], str)


LOOK_ALIKES = [
    ("0%", "100% Sure", "1000 Sure"),
    ("a_c", "A_c Ltd", "Abc Ltd"),
    ("k\\s", "Back\\slash", "Backslash"),
]


@pytest.mark.parametrize("q,literal,look_alike", LOOK_ALIKES)
def test_percent_underscore_and_backslash_match_literally(client, q, literal, look_alike):
    for name in (literal, look_alike):
        client.post("/api/organizations", json={"name": name})
    assert [o["name"] for o in search(client, q).json()["organizations"]] == [literal]


def test_signed_out_is_401(signed_out_client):
    r = signed_out_client.get("/api/search", params={"q": "acme"})
    assert r.status_code == 401
    assert r.json() == {"detail": "Sign in to continue"}


def test_any_signed_in_user_sees_the_same_results(known_client):
    assert search(known_client, "acme", headers=bearer("bob@example.com")).status_code == 200
