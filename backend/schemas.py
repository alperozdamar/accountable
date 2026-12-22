"""Request bodies, with the checks in R11, R15, R20 and R34 and limits on every field."""

from __future__ import annotations

import re
from datetime import date, datetime
from typing import Annotated

from fastapi import Path
from pydantic import BaseModel, ConfigDict, Field, StringConstraints, field_validator, model_validator

from .rules import ACTIVITY_TYPES, CONTACT_STATUSES, INDUSTRIES, STAGES

MAX_NAME = 200
MAX_EMAIL = 254
MAX_PHONE = 50
MAX_WEBSITE = 2000
MAX_TEXT = 10_000
MAX_VALUE = 1_000_000_000
MAX_ID = 2**53

RequiredName = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_NAME)]
OptionalName = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_NAME)]
Email = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_EMAIL)]
Phone = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_PHONE)]
Website = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_WEBSITE)]
LongText = Annotated[str, StringConstraints(strip_whitespace=True, max_length=MAX_TEXT)]
RequiredLongText = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=MAX_TEXT)]
Id = Annotated[int, Field(ge=1, le=MAX_ID)]
# A record id in a URL. Out-of-range ids get a 422 instead of overflowing SQLite.
PathId = Annotated[int, Path(ge=1, le=MAX_ID)]

EMAIL_PATTERN = re.compile(r"^[^@\s]+@[^@\s]+\.[^@\s]+$")


# Set by the backend from the sign-in, never from a request (R69).
USER_COLUMNS = ("created_by_id", "created_by_email", "updated_by_id", "updated_by_email")


class Body(BaseModel):
    model_config = ConfigDict(extra="ignore", str_strip_whitespace=True)

    @model_validator(mode="before")
    @classmethod
    def refuse_user_columns(cls, data):
        if isinstance(data, dict):
            for column in USER_COLUMNS:
                if column in data:
                    raise ValueError(f"{column} is set by the app and can't be sent")
        return data


class OrganizationIn(Body):
    name: RequiredName
    website: Website = ""
    industry: str = ""
    notes: LongText = ""

    @field_validator("industry")
    @classmethod
    def known_industry(cls, value: str) -> str:
        if value and value not in INDUSTRIES:
            raise ValueError("Choose an industry from the list")
        return value


class ContactIn(Body):
    first_name: RequiredName
    last_name: RequiredName
    email: Email = ""
    phone: Phone = ""
    job_title: OptionalName = ""
    organization_id: Id
    status: str = "lead"

    @field_validator("email")
    @classmethod
    def valid_email(cls, value: str) -> str:
        if value and not EMAIL_PATTERN.match(value):
            raise ValueError("Enter a valid email address")
        return value

    @field_validator("status")
    @classmethod
    def known_status(cls, value: str) -> str:
        if value not in CONTACT_STATUSES:
            raise ValueError("Status must be lead, qualified or customer")
        return value


def _check_stage(value: str) -> str:
    if value not in STAGES:
        raise ValueError("Stage must be one of New, Qualified, Proposal, Negotiation, Won or Lost")
    return value


class DealIn(Body):
    name: RequiredName
    organization_id: Id | None = None
    contact_id: Id | None = None
    stage: str = "new"
    value: Annotated[int, Field(ge=0, le=MAX_VALUE, strict=False)]
    probability: Annotated[int, Field(ge=0, le=100)] | None = None
    close_date: date

    @field_validator("stage")
    @classmethod
    def known_stage(cls, value: str) -> str:
        return _check_stage(value)

    @field_validator("value", mode="before")
    @classmethod
    def whole_dollars(cls, value):
        if isinstance(value, float) and not value.is_integer():
            raise ValueError("Value must be in whole dollars")
        return value


class MoveIn(Body):
    stage: str
    above_id: Id | None = None
    below_id: Id | None = None

    @field_validator("stage")
    @classmethod
    def known_stage(cls, value: str) -> str:
        return _check_stage(value)


class ActivityIn(Body):
    type: str
    description: RequiredLongText
    occurred_at: datetime | None = None
    contact_id: Id | None = None
    deal_id: Id | None = None
    follow_up_date: date | None = None
    follow_up_done: bool = False

    @field_validator("type")
    @classmethod
    def known_type(cls, value: str) -> str:
        if value not in ACTIVITY_TYPES:
            raise ValueError("Type must be note, call or email")
        return value

    @field_validator("occurred_at")
    @classmethod
    def no_zone(cls, value: datetime | None) -> datetime | None:
        if value is not None and value.tzinfo is not None:
            value = value.astimezone().replace(tzinfo=None)
        return value.replace(microsecond=0) if value else value

    @model_validator(mode="after")
    def done_needs_date(self):
        if self.follow_up_done and self.follow_up_date is None:
            self.follow_up_done = False
        return self


class DoneIn(Body):
    done: bool = True
