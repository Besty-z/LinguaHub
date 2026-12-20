"""Add expiring password reset tokens."""

from alembic import op
import sqlalchemy as sa

revision = "b872d4a1"
down_revision = "f14a9c2d"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("learners", sa.Column("auth_version", sa.Integer(), nullable=False, server_default="0"))
    op.alter_column("learners", "auth_version", server_default=None)
    op.create_table(
        "password_reset_tokens",
        sa.Column("id", sa.Integer(), primary_key=True),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("learner_id", sa.Integer(), sa.ForeignKey("learners.id", ondelete="CASCADE"), nullable=False),
        sa.Column("expires_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("used_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), nullable=False),
    )
    op.create_index("ix_password_reset_tokens_learner_id", "password_reset_tokens", ["learner_id"])


def downgrade() -> None:
    op.drop_index("ix_password_reset_tokens_learner_id", table_name="password_reset_tokens")
    op.drop_table("password_reset_tokens")
    op.drop_column("learners", "auth_version")
