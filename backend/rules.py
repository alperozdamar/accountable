"""Business rules as plain functions: stages, probabilities, late deals and card positions."""

from __future__ import annotations

from dataclasses import dataclass
from datetime import date

STAGES = ["new", "qualified", "proposal", "negotiation", "won", "lost"]
OPEN_STAGES = ["new", "qualified", "proposal", "negotiation"]
CLOSED_STAGES = ["won", "lost"]

STAGE_LABELS = {
    "new": "New",
    "qualified": "Qualified",
    "proposal": "Proposal",
    "negotiation": "Negotiation",
    "won": "Won",
    "lost": "Lost",
}

# R24
USUAL_PROBABILITY = {
    "new": 10,
    "qualified": 25,
    "proposal": 50,
    "negotiation": 75,
    "won": 100,
    "lost": 0,
}

CONTACT_STATUSES = ["lead", "qualified", "customer"]
ACTIVITY_TYPES = ["note", "call", "email"]  # stage_change is system-only (concern 6)

INDUSTRIES = [
    "Software",
    "Financial services",
    "Healthcare",
    "Manufacturing",
    "Retail",
    "Logistics",
    "Education",
    "Professional services",
    "Energy",
    "Media",
    "Hospitality",
    "Public sector",
]

# Won and Lost columns on the board only show deals closed this recently (concern 4).
CLOSED_WINDOW_DAYS = 90

# Card positions: new columns are numbered in steps of POSITION_STEP. When a card would
# land closer than MIN_GAP to a neighbour, the column is renumbered.
POSITION_STEP = 1000.0
MIN_GAP = 1e-3


def is_open(stage: str) -> bool:
    return stage in OPEN_STAGES


def is_late(stage: str, close_date: date, today: date) -> bool:
    """An open deal whose expected close date is before today."""
    return is_open(stage) and close_date < today


def expected_revenue(value: int, probability: int) -> float:
    return value * probability / 100


def stage_change_text(from_stage: str, to_stage: str) -> str:
    return f"Moved from {STAGE_LABELS[from_stage]} to {STAGE_LABELS[to_stage]}"


@dataclass(frozen=True)
class StageOutcome:
    probability: int
    close_date: date


def apply_stage_rules(
    *,
    old_stage: str,
    new_stage: str,
    old_probability: int,
    new_probability: int | None,
    close_date: date,
    today: date,
) -> StageOutcome:
    """R25 and R26 (concerns 7 and 8).

    new_probability is the probability the same save asked for, or None for a board move.
    """
    if new_stage == old_stage:
        probability = old_probability if new_probability is None else new_probability
        return StageOutcome(probability, close_date)

    if new_probability is not None and new_probability != old_probability:
        probability = new_probability
    else:
        probability = USUAL_PROBABILITY[new_stage]

    if new_stage in CLOSED_STAGES:
        close_date = today
    return StageOutcome(probability, close_date)


def position_at_top(top: float | None) -> float:
    """A position above the column's top card, or the first one in an empty column."""
    return POSITION_STEP if top is None else top - POSITION_STEP


def position_at_bottom(bottom: float | None) -> float:
    """A position below the column's bottom card, or the first one in an empty column."""
    return POSITION_STEP if bottom is None else bottom + POSITION_STEP


def position_between(above: float | None, below: float | None) -> float | None:
    """A position for a card dropped between two neighbours (positions grow downwards).

    Returns None when the neighbours are too close and the column must be renumbered first.
    """
    if above is None:
        return position_at_top(below)
    if below is None:
        return position_at_bottom(above)
    if below - above < MIN_GAP * 2:
        return None
    return (above + below) / 2


def renumber(ids_in_order: list[int]) -> dict[int, float]:
    """Fresh, evenly spaced positions for a column, top to bottom."""
    return {deal_id: POSITION_STEP * (index + 1) for index, deal_id in enumerate(ids_in_order)}
