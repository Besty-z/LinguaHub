"""Add skip reason to plan activities.

Revision ID: b3d5f7a1
Revises: a31c9e8b
Create Date: 2026-12-21
"""

from alembic import op
import sqlalchemy as sa

revision = "b3d5f7a1"
down_revision = "a31c9e8b"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "plan_activities",
        sa.Column("skip_reason", sa.String(length=200), nullable=True),
    )


def downgrade() -> None:
    op.drop_column("plan_activities", "skip_reason")
