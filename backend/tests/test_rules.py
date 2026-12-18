from datetime import date

from backend import rules

TODAY = date(2026, 12, 9)


def test_usual_probabilities():
    assert rules.USUAL_PROBABILITY == {
        "new": 10,
        "qualified": 25,
        "proposal": 50,
        "negotiation": 75,
        "won": 100,
        "lost": 0,
    }


def test_late_rule():
    yesterday, tomorrow = date(2026, 12, 8), date(2026, 12, 10)
    for stage in rules.OPEN_STAGES:
        assert rules.is_late(stage, yesterday, TODAY)
        assert not rules.is_late(stage, TODAY, TODAY)
        assert not rules.is_late(stage, tomorrow, TODAY)
    for stage in rules.CLOSED_STAGES:
        assert not rules.is_late(stage, yesterday, TODAY)


def test_stage_change_takes_usual_probability():
    out = rules.apply_stage_rules(
        old_stage="new",
        new_stage="proposal",
        old_probability=10,
        new_probability=None,
        close_date=date(2027, 1, 1),
        today=TODAY,
    )
    assert out.probability == 50
    assert out.close_date == date(2027, 1, 1)


def test_stage_change_keeps_probability_changed_in_same_save():
    out = rules.apply_stage_rules(
        old_stage="new",
        new_stage="proposal",
        old_probability=10,
        new_probability=60,
        close_date=date(2027, 1, 1),
        today=TODAY,
    )
    assert out.probability == 60


def test_stage_change_ignores_unchanged_hand_set_probability():
    out = rules.apply_stage_rules(
        old_stage="new",
        new_stage="proposal",
        old_probability=33,
        new_probability=33,
        close_date=date(2027, 1, 1),
        today=TODAY,
    )
    assert out.probability == 50


def test_same_stage_keeps_hand_set_probability():
    out = rules.apply_stage_rules(
        old_stage="proposal",
        new_stage="proposal",
        old_probability=50,
        new_probability=65,
        close_date=date(2027, 1, 1),
        today=TODAY,
    )
    assert out.probability == 65


def test_won_and_lost_set_close_date_to_today():
    for stage in ("won", "lost"):
        out = rules.apply_stage_rules(
            old_stage="negotiation",
            new_stage=stage,
            old_probability=75,
            new_probability=None,
            close_date=date(2027, 3, 1),
            today=TODAY,
        )
        assert out.close_date == TODAY
        assert out.probability == rules.USUAL_PROBABILITY[stage]


def test_leaving_won_keeps_close_date():
    out = rules.apply_stage_rules(
        old_stage="won",
        new_stage="negotiation",
        old_probability=100,
        new_probability=None,
        close_date=date(2026, 11, 1),
        today=TODAY,
    )
    assert out.close_date == date(2026, 11, 1)
    assert out.probability == 75
    assert rules.is_late("negotiation", out.close_date, TODAY)


def test_stage_change_text():
    assert rules.stage_change_text("proposal", "negotiation") == "Moved from Proposal to Negotiation"


def test_position_between_neighbours():
    assert rules.position_between(1000, 2000) == 1500


def test_position_at_top_and_bottom():
    top = rules.position_between(None, 1000)
    bottom = rules.position_between(3000, None)
    assert top is not None and top < 1000
    assert bottom is not None and bottom > 3000


def test_position_in_empty_column():
    assert rules.position_between(None, None) == rules.POSITION_STEP


def test_position_needs_renumbering_when_gap_too_small():
    assert rules.position_between(1000, 1000 + rules.MIN_GAP) is None


def test_repeated_moves_eventually_need_renumbering_then_work_again():
    above, below = 1000.0, 2000.0
    for _ in range(200):
        pos = rules.position_between(above, below)
        if pos is None:
            break
        below = pos
    else:
        raise AssertionError("never asked for renumbering")
    fresh = rules.renumber([7, 3, 9])
    assert fresh == {7: 1000.0, 3: 2000.0, 9: 3000.0}
    assert rules.position_between(fresh[7], fresh[3]) == 1500.0


def test_expected_revenue():
    assert rules.expected_revenue(20000, 50) == 10000
