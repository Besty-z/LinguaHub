"""Persist versioned scene journeys and their unique next-day reviews."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "d64a8b31"
# Keep the journey migration after both the WeChat identity and question
# metadata branches so Alembic exposes one unambiguous upgrade head.
down_revision = ("c53f9a20", "d4f6b8c0e2a1")
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "journey_runs",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("run_no", sa.String(32), nullable=False, unique=True),
        sa.Column("learner_id", sa.Integer(), sa.ForeignKey("learners.id", ondelete="CASCADE"), nullable=False),
        sa.Column("scene_no", sa.String(24), nullable=False),
        sa.Column("mode", sa.String(12), nullable=False),
        sa.Column("parent_id", sa.Integer(), sa.ForeignKey("journey_runs.id", ondelete="CASCADE"), unique=True),
        sa.Column("snapshot", postgresql.JSONB(), nullable=False),
        sa.Column("answers", postgresql.JSONB(), nullable=False),
        sa.Column("completed_at", sa.DateTime(timezone=True)),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_journey_runs_learner_id", "journey_runs", ["learner_id"])


def downgrade() -> None:
    op.drop_table("journey_runs")
