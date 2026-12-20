"""Track whether confirmed speaking text came from ASR."""

from alembic import op
import sqlalchemy as sa

revision = "a31c9e8b"
down_revision = "f83a1c4e"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "speaking_turns",
        sa.Column("input_source", sa.String(length=32), server_default="text", nullable=False),
    )
    op.alter_column("speaking_turns", "input_source", server_default=None)


def downgrade() -> None:
    op.drop_column("speaking_turns", "input_source")
