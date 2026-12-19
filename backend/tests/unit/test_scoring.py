from decimal import Decimal
from types import SimpleNamespace

from app.services.scoring import (
    compute_delta,
    grade_answer,
    normalize_answer,
    skill_summary,
)


def make_row(question_no, skill, answer_key, points, content_type="objective"):
    question = SimpleNamespace(
        question_no=question_no,
        skill_type=skill,
        answer_key=answer_key,
        content_type=content_type,
    )
    return SimpleNamespace(question=question, points=Decimal(str(points)))


def test_normalize_answer_handles_case_space_and_multi_select():
    assert normalize_answer(" B ") == "b"
    assert normalize_answer("C, A") == "a,c"
    assert normalize_answer(None) == ""


def test_grade_answer_compares_normalized_values():
    assert grade_answer("B", " b ")
    assert not grade_answer("B", "C")
    assert not grade_answer(None, "A")
    assert not grade_answer("A", "")


def test_skill_summary_scores_objective_and_flags_subjective():
    rows = [
        make_row("Q1", "listening", "A", 30),
        make_row("Q2", "reading", "B", 30),
        make_row("Q3", "vocabulary", "C", 20),
        make_row("Q4", "writing", None, 10, content_type="subjective"),
        make_row("Q5", "speaking", None, 10, content_type="subjective"),
    ]
    answers = {"Q1": "A", "Q2": "C", "Q3": "C"}
    summary = skill_summary(rows, answers)

    assert summary["total_score"] == Decimal("50")
    assert summary["max_total"] == Decimal("80")
    assert summary["skills"]["listening"]["score"] == Decimal("30")
    assert summary["skills"]["reading"]["score"] == Decimal("0")
    assert "writing" in summary["pending_skills"]
    assert "speaking" in summary["pending_skills"]
    assert "writing" not in summary["skills"]


def test_skill_summary_counts_unanswered_as_zero():
    rows = [make_row("Q1", "reading", "A", 30)]
    summary = skill_summary(rows, {})
    assert summary["total_score"] == Decimal("0")
    assert summary["skills"]["reading"]["max_score"] == Decimal("30")


def test_compute_delta_reports_per_skill_changes():
    pre = {
        "scale_id": "CET6-710",
        "total_score": 40.0,
        "skills": [
            {"skill_type": "listening", "score": 10.0},
            {"skill_type": "reading", "score": 30.0},
        ],
    }
    post = {
        "scale_id": "CET6-710",
        "total_score": 60.0,
        "skills": [
            {"skill_type": "listening", "score": 30.0},
            {"skill_type": "reading", "score": 30.0},
        ],
    }
    delta = compute_delta(pre, post)
    assert delta["comparable"] is True
    assert delta["total_delta"] == 20.0
    assert delta["skills"]["listening"]["delta"] == 20.0
    assert delta["skills"]["reading"]["delta"] == 0.0


def test_compute_delta_refuses_scale_mismatch():
    pre = {"scale_id": "CET4-710", "total_score": 10, "skills": []}
    post = {"scale_id": "IELTS-9", "total_score": 6, "skills": []}
    delta = compute_delta(pre, post)
    assert delta["comparable"] is False
    assert delta["reason"] == "scale_mismatch"
