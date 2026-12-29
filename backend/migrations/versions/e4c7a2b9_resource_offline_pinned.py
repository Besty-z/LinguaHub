"""Split resources into online/offline with uploads, and add pinned flags.

Revision ID: e4c7a2b9
Revises: d1b8e5c0
Create Date: 2026-12-29
"""

from alembic import op
import sqlalchemy as sa

revision = "e4c7a2b9"
down_revision = "d1b8e5c0"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "resources",
        sa.Column("source", sa.String(length=8), nullable=False, server_default="online"),
    )
    op.add_column("resources", sa.Column("learner_id", sa.Integer(), nullable=True))
    op.create_foreign_key(
        "fk_resources_learner_id",
        "resources",
        "learners",
        ["learner_id"],
        ["id"],
        ondelete="CASCADE",
    )
    op.create_index("ix_resources_learner_id", "resources", ["learner_id"])
    op.add_column("resources", sa.Column("note", sa.Text(), nullable=True))
    op.add_column(
        "resources", sa.Column("file_url", sa.String(length=255), nullable=True)
    )
    op.add_column(
        "resources", sa.Column("file_name", sa.String(length=160), nullable=True)
    )
    op.add_column(
        "resources", sa.Column("file_kind", sa.String(length=16), nullable=True)
    )
    op.add_column(
        "resources",
        sa.Column("pinned", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    # 既有资料都是运营维护的线上目录
    op.execute("UPDATE resources SET source = 'online'")
    op.alter_column("resources", "source", server_default=None)
    op.alter_column("resources", "pinned", server_default=None)

    op.add_column(
        "mistake_records",
        sa.Column("pinned", sa.Boolean(), nullable=False, server_default=sa.false()),
    )
    op.alter_column("mistake_records", "pinned", server_default=None)


def downgrade() -> None:
    op.drop_column("mistake_records", "pinned")
    op.drop_column("resources", "pinned")
    op.drop_column("resources", "file_kind")
    op.drop_column("resources", "file_name")
    op.drop_column("resources", "file_url")
    op.drop_column("resources", "note")
    op.drop_index("ix_resources_learner_id", table_name="resources")
    op.drop_constraint("fk_resources_learner_id", "resources", type_="foreignkey")
    op.drop_column("resources", "learner_id")
    op.drop_column("resources", "source")
