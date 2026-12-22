"""Who added and who last changed each record: eight columns, all optional.

Revision ID: 0002
Revises: 0001
Create Date: 2026-12-22
"""

import sqlalchemy as sa
from alembic import op

revision = "0002"
down_revision = "0001"
branch_labels = None
depends_on = None

TABLES = ("organizations", "contacts", "deals", "activities")
COLUMNS = (
    ("created_by_id", 100),
    ("created_by_email", 254),
    ("updated_by_id", 100),
    ("updated_by_email", 254),
)


def upgrade() -> None:
    for table in TABLES:
        for name, length in COLUMNS:
            op.add_column(table, sa.Column(name, sa.String(length), nullable=True))


def downgrade() -> None:
    for table in TABLES:
        for name, _length in COLUMNS:
            op.drop_column(table, name)
