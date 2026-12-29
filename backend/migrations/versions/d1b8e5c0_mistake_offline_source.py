"""Split mistakes into online/offline sources with photo support.

Revision ID: d1b8e5c0
Revises: b8e4c1d7
Create Date: 2026-12-29
"""

from alembic import op
import sqlalchemy as sa

revision = "d1b8e5c0"
down_revision = "b8e4c1d7"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column(
        "mistake_records",
        sa.Column(
            "source", sa.String(length=8), nullable=False, server_default="online"
        ),
    )
    op.add_column(
        "mistake_records", sa.Column("title", sa.String(length=120), nullable=True)
    )
    op.add_column(
        "mistake_records", sa.Column("skill_type", sa.String(length=16), nullable=True)
    )
    op.add_column("mistake_records", sa.Column("note", sa.Text(), nullable=True))
    op.add_column(
        "mistake_records", sa.Column("photo_url", sa.String(length=255), nullable=True)
    )
    # 既有记录都是练习/测评答错自动收录的线上错题
    op.execute("UPDATE mistake_records SET source = 'online'")
    op.alter_column("mistake_records", "source", server_default=None)
    # 线下错题没有题库题目，question_id 需要可为空
    op.alter_column(
        "mistake_records",
        "question_id",
        existing_type=sa.Integer(),
        nullable=True,
    )


def downgrade() -> None:
    op.execute("DELETE FROM mistake_records WHERE question_id IS NULL")
    op.alter_column(
        "mistake_records",
        "question_id",
        existing_type=sa.Integer(),
        nullable=False,
    )
    op.drop_column("mistake_records", "photo_url")
    op.drop_column("mistake_records", "note")
    op.drop_column("mistake_records", "skill_type")
    op.drop_column("mistake_records", "title")
    op.drop_column("mistake_records", "source")
