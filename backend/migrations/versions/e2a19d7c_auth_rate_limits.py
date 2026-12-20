"""Add shared persistent rate limits for auth endpoints."""

from alembic import op
import sqlalchemy as sa

revision = "e2a19d7c"
down_revision = "b872d4a1"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "auth_rate_limits",
        sa.Column("action", sa.String(32), primary_key=True),
        sa.Column("bucket_hash", sa.String(64), primary_key=True),
        sa.Column("window_started_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("request_count", sa.Integer(), nullable=False),
    )
    op.create_index("ix_auth_rate_limits_window_started_at", "auth_rate_limits", ["window_started_at"])


def downgrade() -> None:
    op.drop_index("ix_auth_rate_limits_window_started_at", table_name="auth_rate_limits")
    op.drop_table("auth_rate_limits")
