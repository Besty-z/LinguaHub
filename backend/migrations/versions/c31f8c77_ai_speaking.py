"""Add AI speaking sessions and feedback.

Revision ID: c31f8c77
Revises: 2f8d1c4a
Create Date: 2026-12-19
"""

from alembic import op
import sqlalchemy as sa

revision = "c31f8c77"
down_revision = "2f8d1c4a"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "speaking_sessions",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("session_no", sa.String(24), nullable=False, unique=True),
        sa.Column("learner_id", sa.Integer(), sa.ForeignKey("learners.id"), nullable=False),
        sa.Column("scenario_code", sa.String(32), nullable=False),
        sa.Column("topic", sa.String(200), nullable=True),
        sa.Column("exam_track", sa.String(8), nullable=True),
        sa.Column("difficulty", sa.String(16), nullable=False),
        sa.Column("status", sa.String(16), nullable=False, server_default="in_progress"),
        sa.Column("started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("ended_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_speaking_sessions_learner_id", "speaking_sessions", ["learner_id"])
    op.create_table(
        "speaking_turns",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("turn_no", sa.String(24), nullable=False, unique=True),
        sa.Column("session_id", sa.Integer(), sa.ForeignKey("speaking_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("sequence_no", sa.Integer(), nullable=False),
        sa.Column("speaker", sa.String(16), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("model_id", sa.String(120), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint("session_id", "sequence_no", name="ux_speaking_turn_sequence"),
    )
    op.create_index("ix_speaking_turns_session_id", "speaking_turns", ["session_id"])
    op.create_table(
        "speaking_feedback",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("feedback_no", sa.String(24), nullable=False, unique=True),
        sa.Column("session_id", sa.Integer(), sa.ForeignKey("speaking_sessions.id", ondelete="CASCADE"), nullable=False),
        sa.Column("turn_id", sa.Integer(), sa.ForeignKey("speaking_turns.id"), nullable=True),
        sa.Column("feedback_type", sa.String(24), nullable=False),
        sa.Column("content", sa.Text(), nullable=False),
        sa.Column("model_id", sa.String(120), nullable=False),
        sa.Column("prompt_version", sa.String(40), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_speaking_feedback_session_id", "speaking_feedback", ["session_id"])


def downgrade() -> None:
    op.drop_index("ix_speaking_feedback_session_id", table_name="speaking_feedback")
    op.drop_table("speaking_feedback")
    op.drop_index("ix_speaking_turns_session_id", table_name="speaking_turns")
    op.drop_table("speaking_turns")
    op.drop_index("ix_speaking_sessions_learner_id", table_name="speaking_sessions")
    op.drop_table("speaking_sessions")
