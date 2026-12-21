"""Add question type and translation to exercise questions.

Revision ID: d4f6b8c0e2a1
Revises: c5e7a9b2
Create Date: 2026-12-21
"""

import json

import sqlalchemy as sa
from alembic import op

from app.services.question_meta import infer_question_type, translation_for

revision = "d4f6b8c0e2a1"
down_revision = "c5e7a9b2"
branch_labels = None
depends_on = None

DIFFICULTY_CYCLE = ("easy", "medium", "hard")


def _json_value(value: object) -> list:
    if isinstance(value, str):
        try:
            return json.loads(value)
        except ValueError:
            return []
    return list(value or [])


def upgrade() -> None:
    op.add_column(
        "exercise_questions",
        sa.Column("question_type", sa.String(length=24), nullable=True),
    )
    op.add_column(
        "exercise_questions",
        sa.Column("translation", sa.Text(), nullable=True),
    )

    bind = op.get_bind()
    rows = bind.execute(
        sa.text(
            "SELECT id, skill_type, exam_track, prompt, knowledge_tags, segments "
            "FROM exercise_questions "
            "ORDER BY skill_type, exam_track, question_no"
        )
    ).mappings().all()
    counters: dict[tuple[str, str], int] = {}
    for row in rows:
        key = (row["skill_type"], row["exam_track"])
        difficulty = DIFFICULTY_CYCLE[counters.get(key, 0) % len(DIFFICULTY_CYCLE)]
        counters[key] = counters.get(key, 0) + 1
        bind.execute(
            sa.text(
                "UPDATE exercise_questions "
                "SET question_type = :question_type, translation = :translation, "
                "difficulty = CASE WHEN difficulty = 'medium' THEN :difficulty ELSE difficulty END "
                "WHERE id = :id"
            ),
            {
                "id": row["id"],
                "question_type": infer_question_type(
                    row["skill_type"],
                    row["prompt"],
                    _json_value(row["knowledge_tags"]),
                    _json_value(row["segments"]),
                ),
                "translation": translation_for(row["prompt"]),
                "difficulty": difficulty,
            },
        )


def downgrade() -> None:
    op.drop_column("exercise_questions", "translation")
    op.drop_column("exercise_questions", "question_type")
