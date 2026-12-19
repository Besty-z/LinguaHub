"""Add daily study minutes to learning plans.

Revision ID: 2f8d1c4a
Revises: 07ac41832ae4
Create Date: 2026-12-19
"""

from alembic import op
import sqlalchemy as sa

revision = "2f8d1c4a"
down_revision = "07ac41832ae4"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "learning_plans",
        sa.Column("daily_minutes", sa.Integer(), server_default="60", nullable=False),
    )
    op.alter_column("learning_plans", "daily_minutes", server_default=None)


def downgrade() -> None:
    op.drop_column("learning_plans", "daily_minutes")
