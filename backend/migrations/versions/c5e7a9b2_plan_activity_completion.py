"""Add completion source and achieved flag to plan activities.

Revision ID: c5e7a9b2
Revises: b3d5f7a1
Create Date: 2026-12-21
"""

from alembic import op
import sqlalchemy as sa

revision = "c5e7a9b2"
down_revision = "b3d5f7a1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "plan_activities",
        sa.Column("completion_source", sa.String(length=16), nullable=True),
    )
    op.add_column(
        "plan_activities",
        sa.Column(
            "achieved", sa.Boolean(), nullable=False, server_default=sa.false()
        ),
    )
    op.alter_column("plan_activities", "achieved", server_default=None)


def downgrade() -> None:
    op.drop_column("plan_activities", "achieved")
    op.drop_column("plan_activities", "completion_source")
