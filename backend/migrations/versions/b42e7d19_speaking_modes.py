"""Add backward-compatible speaking mode and reuse metadata."""
from alembic import op
import sqlalchemy as sa

revision = "b42e7d19"
down_revision = "a31c9e8b"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("speaking_turns", sa.Column("response_mode", sa.String(16), nullable=False, server_default="learning"))
    op.add_column("speaking_turns", sa.Column("chinese_help", sa.Boolean(), nullable=False, server_default=sa.true()))
    op.add_column("speaking_turns", sa.Column("cache_key", sa.String(64), nullable=True))
    op.add_column("speaking_turns", sa.Column("cache_hit", sa.Boolean(), nullable=False, server_default=sa.false()))
    op.create_index("ix_speaking_turns_cache_key", "speaking_turns", ["cache_key"])


def downgrade() -> None:
    op.drop_index("ix_speaking_turns_cache_key", table_name="speaking_turns")
    for column in ("cache_hit", "cache_key", "chinese_help", "response_mode"):
        op.drop_column("speaking_turns", column)
