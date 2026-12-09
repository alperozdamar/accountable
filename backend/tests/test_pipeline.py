def test_columns_in_order_with_totals(known_client):
    board = known_client.get("/api/pipeline").json()
    cols = {c["stage"]: c for c in board["columns"]}
    assert [c["stage"] for c in board["columns"]] == ["new", "qualified", "proposal", "negotiation", "won", "lost"]
    assert (cols["new"]["count"], cols["new"]["total_value"], cols["new"]["expected_revenue"]) == (1, 10000, 1000)
    assert (cols["qualified"]["count"], cols["qualified"]["total_value"]) == (0, 0)
    assert (cols["proposal"]["total_value"], cols["proposal"]["expected_revenue"]) == (20000, 10000)
    assert (cols["negotiation"]["total_value"], cols["negotiation"]["expected_revenue"]) == (40000, 30000)
    assert board["totals"] == {"open_count": 3, "open_value": 70000, "expected_revenue": 41000, "late_count": 1}


def test_won_and_lost_show_last_90_days(known_client):
    cols = {c["stage"]: c for c in known_client.get("/api/pipeline").json()["columns"]}
    assert [d["name"] for d in cols["won"]["deals"]] == ["Acme won Dec", "Beta won Oct"]
    assert cols["won"]["older_count"] == 2 and cols["won"]["total_value"] == 80000
    assert [d["name"] for d in cols["lost"]["deals"]] == ["Acme lost Nov"]
    assert cols["lost"]["older_count"] == 1 and cols["lost"]["total_value"] == 25000
    assert cols["new"]["older_count"] == 0


def test_cards_carry_what_the_board_shows(known_client):
    cols = {c["stage"]: c for c in known_client.get("/api/pipeline").json()["columns"]}
    card = cols["proposal"]["deals"][0]
    assert card["name"] == "Acme proposal" and card["organization_name"] == "Acme Corp"
    assert card["value"] == 20000 and card["probability"] == 50 and card["close_date"] == "2026-12-04"
    assert card["late"] is True


def test_columns_follow_positions(known_client):
    known_client.post("/api/deals/5/move", json={"stage": "won", "below_id": 4})
    cols = {c["stage"]: c for c in known_client.get("/api/pipeline").json()["columns"]}
    assert [d["id"] for d in cols["won"]["deals"]] == [5, 4]
