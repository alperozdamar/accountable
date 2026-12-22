"""First tables: organizations, contacts, deals and activities.

Revision ID: 0001
Revises:
Create Date: 2026-12-09
"""

import sqlalchemy as sa
from alembic import op

revision = "0001"
down_revision = None
branch_labels = None
depends_on = None


# Ids go up to 2**53 (R54), more than Postgres's 32-bit Integer holds. SQLite keeps Integer.
BIG_ID = sa.BigInteger().with_variant(sa.Integer(), "sqlite")


def _timestamps() -> list[sa.Column]:
    return [
        sa.Column("created_at", sa.DateTime(), nullable=False, server_default=sa.func.current_timestamp()),
        sa.Column("updated_at", sa.DateTime(), nullable=False, server_default=sa.func.current_timestamp()),
    ]


def _organization_name(on_sqlite: bool) -> sa.Column:
    # SQLite compares names without regard to case with NOCASE. Postgres has no such collation,
    # so it gets a unique index on lower(name) instead (below).
    if on_sqlite:
        return sa.Column("name", sa.String(200, collation="NOCASE"), nullable=False, unique=True)
    return sa.Column("name", sa.String(200), nullable=False)


def upgrade() -> None:
    on_sqlite = op.get_context().dialect.name == "sqlite"
    op.create_table(
        "organizations",
        sa.Column("id", BIG_ID, primary_key=True),
        _organization_name(on_sqlite),
        sa.Column("website", sa.String(2000), nullable=False),
        sa.Column("industry", sa.String(100), nullable=False),
        sa.Column("notes", sa.Text(), nullable=False),
        *_timestamps(),
        sqlite_autoincrement=True,
    )
    if not on_sqlite:
        op.create_index("ux_organizations_name_lower", "organizations", [sa.text("lower(name)")], unique=True)
    op.create_table(
        "contacts",
        sa.Column("id", BIG_ID, primary_key=True),
        sa.Column("first_name", sa.String(200), nullable=False),
        sa.Column("last_name", sa.String(200), nullable=False),
        sa.Column("email", sa.String(254), nullable=False),
        sa.Column("phone", sa.String(50), nullable=False),
        sa.Column("job_title", sa.String(200), nullable=False),
        sa.Column(
            "organization_id",
            BIG_ID,
            sa.ForeignKey("organizations.id", ondelete="RESTRICT"),
            nullable=False,
        ),
        sa.Column("status", sa.String(20), nullable=False, server_default="lead"),
        *_timestamps(),
        sqlite_autoincrement=True,
    )
    op.create_index("ix_contacts_organization_id", "contacts", ["organization_id"])
    op.create_table(
        "deals",
        sa.Column("id", BIG_ID, primary_key=True),
        sa.Column("name", sa.String(200), nullable=False),
        sa.Column(
            "organization_id",
            BIG_ID,
            sa.ForeignKey("organizations.id", ondelete="SET NULL"),
            nullable=True,
        ),
        sa.Column("contact_id", BIG_ID, sa.ForeignKey("contacts.id", ondelete="SET NULL"), nullable=True),
        sa.Column("stage", sa.String(20), nullable=False),
        sa.Column("value", sa.Integer(), nullable=False),
        sa.Column("probability", sa.Integer(), nullable=False),
        sa.Column("close_date", sa.Date(), nullable=False),
        sa.Column("position", sa.Float(), nullable=False),
        *_timestamps(),
        sqlite_autoincrement=True,
    )
    op.create_index("ix_deals_organization_id", "deals", ["organization_id"])
    op.create_index("ix_deals_contact_id", "deals", ["contact_id"])
    op.create_table(
        "activities",
        sa.Column("id", BIG_ID, primary_key=True),
        sa.Column("type", sa.String(20), nullable=False),
        sa.Column("description", sa.Text(), nullable=False),
        sa.Column("occurred_at", sa.DateTime(), nullable=False),
        sa.Column("contact_id", BIG_ID, sa.ForeignKey("contacts.id", ondelete="SET NULL"), nullable=True),
        sa.Column("deal_id", BIG_ID, sa.ForeignKey("deals.id", ondelete="SET NULL"), nullable=True),
        sa.Column("deal_name", sa.String(200), nullable=True),
        sa.Column("from_stage", sa.String(20), nullable=True),
        sa.Column("to_stage", sa.String(20), nullable=True),
        sa.Column("follow_up_date", sa.Date(), nullable=True),
        sa.Column("follow_up_done", sa.Boolean(), nullable=False, server_default=sa.false()),
        *_timestamps(),
        sqlite_autoincrement=True,
    )
    op.create_index("ix_activities_contact_id", "activities", ["contact_id"])
    op.create_index("ix_activities_deal_id", "activities", ["deal_id"])


def downgrade() -> None:
    op.drop_table("activities")
    op.drop_table("deals")
    op.drop_table("contacts")
    op.drop_table("organizations")
