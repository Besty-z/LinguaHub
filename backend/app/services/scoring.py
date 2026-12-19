"""判分与分项成绩计算（纯函数，便于单元测试）。"""

from decimal import Decimal
from typing import Any, Iterable

from ..constants import SKILLS


def normalize_answer(value: Any) -> str:
    """答案归一化：去空白、转小写、多选项按字母排序。

    支持 "B" / "b " / "A,C" / "c,a" 等写法；非字母答案保持原文本比较。
    """

    if value is None:
        return ""
    text = str(value).strip().lower()
    if not text:
        return ""
    if "," in text:
        parts = [part.strip() for part in text.split(",") if part.strip()]
        return ",".join(sorted(parts))
    return "".join(text.split())


def is_objective(question: Any) -> bool:
    """有标准答案且非主观题的题目参与自动判分（含带音频的听力题）。"""

    if getattr(question, "content_type", "objective") == "subjective":
        return False
    return getattr(question, "answer_key", None) is not None


def grade_answer(answer_key: str | None, answer: Any) -> bool:
    expected = normalize_answer(answer_key)
    actual = normalize_answer(answer)
    if not expected or not actual:
        return False
    return expected == actual


def skill_summary(
    form_rows: Iterable[Any], answers_by_question_no: dict[str, Any]
) -> dict[str, Any]:
    """按技能汇总客观题得分。

    form_rows 需包含 question 与 points 属性（TestFormQuestion + ExerciseQuestion）。
    主观题（写作/口语）不参与自动判分，返回待评分技能列表，不伪造分数。
    """

    scores: dict[str, dict[str, Decimal]] = {}
    pending: set[str] = set()

    for row in form_rows:
        question = row.question
        if not is_objective(question):
            pending.add(question.skill_type)
            continue
        bucket = scores.setdefault(
            question.skill_type,
            {"score": Decimal("0"), "max_score": Decimal("0")},
        )
        bucket["max_score"] += Decimal(row.points)
        answer = answers_by_question_no.get(question.question_no)
        if answer is not None and grade_answer(question.answer_key, answer):
            bucket["score"] += Decimal(row.points)

    total = sum((item["score"] for item in scores.values()), Decimal("0"))
    max_total = sum((item["max_score"] for item in scores.values()), Decimal("0"))
    return {
        "skills": scores,
        "pending_skills": sorted(pending),
        "total_score": total,
        "max_total": max_total,
    }


def compute_delta(pre: dict[str, Any], post: dict[str, Any]) -> dict[str, Any]:
    """计算“后测－前测”。量尺不一致时拒绝比较，返回标记而不是混算。"""

    if pre.get("scale_id") != post.get("scale_id"):
        return {"comparable": False, "reason": "scale_mismatch", "skills": {}}

    pre_skills = {item["skill_type"]: item for item in pre.get("skills", [])}
    post_skills = {item["skill_type"]: item for item in post.get("skills", [])}
    skills: dict[str, Any] = {}
    for skill in SKILLS:
        before = pre_skills.get(skill)
        after = post_skills.get(skill)
        if before is None or after is None:
            continue
        skills[skill] = {
            "pre": before["score"],
            "post": after["score"],
            "delta": round(float(after["score"]) - float(before["score"]), 1),
        }
    total_delta = round(float(post["total_score"]) - float(pre["total_score"]), 1)
    return {"comparable": True, "total_delta": total_delta, "skills": skills}
