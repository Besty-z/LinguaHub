"""Add exam tracks and frequency tier to vocabulary entries.

Revision ID: e7f9a1c3
Revises: d64a8b31
Create Date: 2026-12-24
"""

from alembic import op
import sqlalchemy as sa

revision = "e7f9a1c3"
down_revision = "d64a8b31"
branch_labels = None
depends_on = None

# 已有种子词条的考试方向与词频，避免升级后全部落到默认值
EXISTING = [
    ("mitigate", "CET6,IELTS", "medium"),
    ("coherent", "CET6,IELTS", "medium"),
    ("inevitable", "CET6", "high"),
    ("substantial", "CET6,IELTS", "medium"),
    ("deteriorate", "CET6,IELTS", "low"),
    ("ambiguous", "CET6", "medium"),
    ("sustainable", "CET6,IELTS", "high"),
    ("reluctant", "CET6", "medium"),
    ("fluctuate", "CET6", "medium"),
    ("allocate", "CET6,IELTS", "medium"),
]


def upgrade() -> None:
    op.add_column(
        "vocabulary_entries",
        sa.Column("exam_tracks", sa.String(length=40), nullable=False, server_default=""),
    )
    op.add_column(
        "vocabulary_entries",
        sa.Column("frequency", sa.String(length=8), nullable=False, server_default="medium"),
    )
    op.alter_column("vocabulary_entries", "exam_tracks", server_default=None)
    op.alter_column("vocabulary_entries", "frequency", server_default=None)

    for lemma, tracks, frequency in EXISTING:
        op.execute(
            sa.text(
                "UPDATE vocabulary_entries SET exam_tracks = :tracks, frequency = :frequency "
                "WHERE lemma = :lemma"
            ).bindparams(lemma=lemma, tracks=tracks, frequency=frequency)
        )


def downgrade() -> None:
    op.drop_column("vocabulary_entries", "frequency")
    op.drop_column("vocabulary_entries", "exam_tracks")
