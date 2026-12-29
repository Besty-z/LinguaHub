"""Add Chinese-English translation items to the writing question bank.

Revision ID: b8e4c1d7
Revises: e7f9a1c3
Create Date: 2026-12-29
"""

import json
from datetime import date

import sqlalchemy as sa
from alembic import op

from app.services.question_meta import TRANSLATION

revision = "b8e4c1d7"
down_revision = "e7f9a1c3"
branch_labels = None
depends_on = None

# (考试方向, 关联资料标题, 难度, 题干, 作答要点)
QUESTIONS = [
    (
        "CET4",
        "四级写作与口语练习示例（自编）",
        "easy",
        "把下面这句话翻译成英文：随着手机支付的普及，越来越多的人出门不再携带现金。（约 30 词）",
        [
            "先定主句：手机支付普及、携带现金的人减少",
            "可用 with the popularity of... 或 more and more people... 组织结构",
            "检查时态与主谓一致，全句用现在时",
        ],
    ),
    (
        "CET4",
        "四级写作与口语练习示例（自编）",
        "medium",
        "把下面这句话翻译成英文：学校图书馆将在考试周延长开放时间，方便学生复习。（约 30 词）",
        [
            "明确主语是图书馆，谓语用将来时",
            "后半句表目的，可用 so that 或 to make it easier for students to...",
            "不要漏译“考试周”这一时间状语",
        ],
    ),
    (
        "CET6",
        "六级写作与口语练习示例（自编）",
        "medium",
        "把下面这句话翻译成英文：尽管远程办公提高了工作效率，但它也削弱了团队成员之间的日常交流。（约 35 词）",
        [
            "用 Although / While 引导让步状语从句，主句写负面影响",
            "“提高效率”“削弱交流”宜用名词化结构，如 improve efficiency / weaken communication",
            "注意转折处不重复使用 but",
        ],
    ),
    (
        "CET6",
        "六级写作与口语练习示例（自编）",
        "hard",
        "把下面这句话翻译成英文：只有把学到的知识用于实践，我们才能真正理解它的价值。（约 35 词）",
        [
            "“只有……才……”用 Only by doing... can we... 的倒装结构",
            "“学到的知识”可译为 the knowledge we have learned 或 what we have learned",
            "检查倒装后助动词与主语的位置",
        ],
    ),
    (
        "IELTS",
        "雅思阅读与写作示例（自编）",
        "medium",
        "把下面这句话翻译成英文：越来越多的人意识到，城市绿地对身心健康的重要性远远超出人们的想象。（约 40 词）",
        [
            "主句用 More and more people are aware that... 结构",
            "“远远超出想象”可用 go far beyond what people expect",
            "并列的两个名词（身体健康与心理健康）不要漏译",
        ],
    ),
    (
        "IELTS",
        "雅思阅读与写作示例（自编）",
        "hard",
        "把下面这句话翻译成英文：与其抱怨交通拥堵，不如支持政府发展公共交通系统。（约 40 词）",
        [
            "用 Rather than... 或 Instead of complaining..., we should... 表达“与其……不如……”",
            "“发展公共交通系统”可用 develop the public transport system",
            "保证比较对象一致：抱怨与支持并列",
        ],
    ),
]


def upgrade() -> None:
    bind = op.get_bind()
    year = date.today().year
    prefix = f"QST-{year}-"
    last_no = bind.execute(
        sa.text(
            "SELECT COALESCE(MAX(CAST(SUBSTRING(question_no FROM 10 FOR 4) AS INTEGER)), 0) "
            "FROM exercise_questions WHERE question_no LIKE :prefix"
        ),
        {"prefix": f"{prefix}%"},
    ).scalar_one()
    created = 0
    for track, resource_title, difficulty, prompt, guiding in QUESTIONS:
        # 幂等：同题干的题目已存在时跳过
        exists = bind.execute(
            sa.text("SELECT 1 FROM exercise_questions WHERE prompt = :prompt"),
            {"prompt": prompt},
        ).first()
        if exists:
            continue
        resource_id = bind.execute(
            sa.text("SELECT id FROM resources WHERE title = :title"),
            {"title": resource_title},
        ).scalar_one_or_none()
        last_no += 1
        created += 1
        bind.execute(
            sa.text(
                "INSERT INTO exercise_questions ("
                "question_no, resource_id, exam_track, skill_type, difficulty, question_type, "
                "knowledge_tags, content_type, prompt, passage, options, answer_key, "
                "score_value, audio_url, segments, guiding_points, created_at, updated_at"
                ") VALUES ("
                ":question_no, :resource_id, :exam_track, 'writing', :difficulty, :question_type, "
                "CAST(:knowledge_tags AS JSON), 'subjective', :prompt, NULL, CAST('[]' AS JSON), NULL, "
                "10, NULL, CAST('[]' AS JSON), CAST(:guiding_points AS JSON), NOW(), NOW()"
                ")"
            ),
            {
                "question_no": f"{prefix}{last_no:04d}",
                "resource_id": resource_id,
                "exam_track": track,
                "difficulty": difficulty,
                "question_type": TRANSLATION,
                "knowledge_tags": json.dumps(["翻译"], ensure_ascii=False),
                "prompt": prompt,
                "guiding_points": json.dumps(guiding, ensure_ascii=False),
            },
        )
    if created:
        # 让后续业务编号接着用，避免与新建题目撞号
        bind.execute(
            sa.text(
                "INSERT INTO number_sequences (prefix, year, last_value) VALUES ('QST', :year, :value) "
                "ON CONFLICT (prefix, year) DO UPDATE "
                "SET last_value = GREATEST(number_sequences.last_value, :value)"
            ),
            {"year": year, "value": last_no},
        )


def downgrade() -> None:
    bind = op.get_bind()
    for _track, _resource_title, _difficulty, prompt, _guiding in QUESTIONS:
        bind.execute(
            sa.text("DELETE FROM exercise_questions WHERE prompt = :prompt"),
            {"prompt": prompt},
        )
