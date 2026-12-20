"""Add daily learner study records for streaks and leaderboard."""

from alembic import op
import sqlalchemy as sa

revision = "d7f2e8a1"
down_revision = "e2a19d7c"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "learner_study_days",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("study_day_no", sa.String(24), nullable=False),
        sa.Column("learner_id", sa.Integer(), sa.ForeignKey("learners.id", ondelete="CASCADE"), nullable=False),
        sa.Column("study_date", sa.Date(), nullable=False),
        sa.Column("minutes", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("points", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("source", sa.String(24), nullable=False, server_default="check_in"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("study_day_no", name="ux_learner_study_days_no"),
        sa.UniqueConstraint("learner_id", "study_date", name="ux_learner_study_day"),
    )
    op.create_index("ix_learner_study_days_learner_id", "learner_study_days", ["learner_id"])
    op.create_index("ix_learner_study_days_study_date", "learner_study_days", ["study_date"])


def downgrade() -> None:
    op.drop_index("ix_learner_study_days_study_date", table_name="learner_study_days")
    op.drop_index("ix_learner_study_days_learner_id", table_name="learner_study_days")
    op.drop_table("learner_study_days")
