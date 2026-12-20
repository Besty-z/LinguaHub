"""Persist append-only AI formative writing scores."""

from alembic import op
import sqlalchemy as sa

revision = "f83a1c4e"
down_revision = "d7f2e8a1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "writing_ai_score_records",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("score_no", sa.String(24), nullable=False),
        sa.Column("attempt_id", sa.Integer(), sa.ForeignKey("practice_attempts.id", ondelete="CASCADE"), nullable=False),
        sa.Column("learner_id", sa.Integer(), sa.ForeignKey("learners.id", ondelete="CASCADE"), nullable=False),
        sa.Column("question_id", sa.Integer(), sa.ForeignKey("exercise_questions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("total_score", sa.Numeric(6, 1), nullable=False),
        sa.Column("max_score", sa.Numeric(6, 1), nullable=False),
        sa.Column("dimension_feedback", sa.JSON(), nullable=False),
        sa.Column("strengths", sa.JSON(), nullable=False),
        sa.Column("improvements", sa.JSON(), nullable=False),
        sa.Column("model_id", sa.String(100), nullable=False),
        sa.Column("prompt_version", sa.String(64), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="valid"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("score_no", name="ux_writing_ai_score_records_no"),
    )
    op.create_index("ix_writing_ai_score_records_attempt_id", "writing_ai_score_records", ["attempt_id"])
    op.create_index("ix_writing_ai_score_records_learner_id", "writing_ai_score_records", ["learner_id"])
    op.create_index("ix_writing_ai_score_attempt_created", "writing_ai_score_records", ["attempt_id", "created_at"])


def downgrade() -> None:
    op.drop_index("ix_writing_ai_score_attempt_created", table_name="writing_ai_score_records")
    op.drop_index("ix_writing_ai_score_records_learner_id", table_name="writing_ai_score_records")
    op.drop_index("ix_writing_ai_score_records_attempt_id", table_name="writing_ai_score_records")
    op.drop_table("writing_ai_score_records")
