from decimal import Decimal
from typing import Any

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .models import (
    ExerciseQuestion,
    Resource,
    SkillScore,
    TestAttempt,
    TestFormQuestion,
)
from .services.scoring import is_objective
from .services.question_meta import infer_question_type, translation_for


def _num(value: Decimal | float | None) -> float:
    return float(value or 0)


def question_payload(question: ExerciseQuestion, include_answer: bool = False) -> dict[str, Any]:
    """题目展示数据；默认不返回答案，提交后才由判分接口回传。"""

    payload: dict[str, Any] = {
        "question_no": question.question_no,
        "exam_track": question.exam_track,
        "skill_type": question.skill_type,
        "difficulty": question.difficulty,
        "question_type": question.question_type
        or infer_question_type(
            question.skill_type,
            question.prompt,
            question.knowledge_tags,
            question.segments,
        ),
        "translation": question.translation or translation_for(question.prompt),
        "content_type": question.content_type,
        "prompt": question.prompt,
        "passage": question.passage,
        "options": question.options or [],
        "knowledge_tags": question.knowledge_tags or [],
        "score_value": _num(question.score_value),
        "audio_url": question.audio_url,
        "segments": question.segments or [],
        "guiding_points": question.guiding_points or [],
        "resource_no": question.resource.resource_no if question.resource else None,
        "resource_title": question.resource.title if question.resource else None,
    }
    if include_answer:
        payload["answer_key"] = question.answer_key
        payload["explanation"] = question.explanation
    return payload


def resource_payload(resource: Resource, question_count: int = 0) -> dict[str, Any]:
    return {
        "resource_no": resource.resource_no,
        "title": resource.title,
        "summary": resource.summary,
        "source_name": resource.source_name,
        "source_url": resource.source_url,
        "exam_tracks": resource.exam_tracks or [],
        "skill_types": resource.skill_types or [],
        "level_range": resource.level_range,
        "format": resource.format,
        "access_method": resource.access_method,
        "permission_status": resource.permission_status,
        "permission_note": resource.permission_note,
        "question_count": question_count,
        "source": resource.source or "online",
        "pinned": bool(resource.pinned),
        # 以下字段仅线下资料有值，线上资料为 null
        "note": resource.note,
        "file_url": resource.file_url,
        "file_name": resource.file_name,
        "file_kind": resource.file_kind,
        "created_at": resource.created_at,
    }


def count_questions(db: Session, resource_id: int) -> int:
    return int(
        db.execute(
            select(func.count(ExerciseQuestion.id)).where(
                ExerciseQuestion.resource_id == resource_id
            )
        ).scalar_one()
    )


def blueprint_payload(blueprint: Any) -> dict[str, Any]:
    return {
        "blueprint_no": blueprint.blueprint_no,
        "title": blueprint.title,
        "exam_track": blueprint.exam_track,
        "version": blueprint.version,
        "skill_type": blueprint.skill_type,
        "question_count": blueprint.question_count,
        "total_points": _num(blueprint.total_points),
        "duration_minutes": blueprint.duration_minutes,
        "rubric_version": blueprint.rubric_version,
        "form_variants": sorted(form.variant for form in blueprint.forms),
    }


def form_question_rows(db: Session, form_id: int) -> list[TestFormQuestion]:
    return list(
        db.execute(
            select(TestFormQuestion)
            .where(TestFormQuestion.test_form_id == form_id)
            .order_by(TestFormQuestion.position)
        ).scalars()
    )


def attempt_summary(db: Session, attempt: TestAttempt) -> dict[str, Any]:
    rows = form_question_rows(db, attempt.form_id)
    max_total = sum(
        (Decimal(row.points) for row in rows if is_objective(row.question)),
        Decimal("0"),
    )
    scores = list(
        db.execute(
            select(SkillScore)
            .where(SkillScore.attempt_id == attempt.id)
            .order_by(SkillScore.skill_type)
        ).scalars()
    )
    pending = sorted(
        {
            row.question.skill_type
            for row in rows
            if not is_objective(row.question)
        }
    )
    return {
        "test_attempt_no": attempt.test_attempt_no,
        "phase": attempt.phase,
        "status": attempt.status,
        "total_score": _num(attempt.total_score),
        "max_total": _num(max_total),
        "scale_id": attempt.scale_id,
        "rubric_version": attempt.rubric_version,
        "submitted_at": attempt.submitted_at,
        "skills": [
            {
                "skill_type": score.skill_type,
                "score": _num(score.score),
                "max_score": _num(score.max_score),
                "scale_id": score.scale_id,
            }
            for score in scores
        ],
        "pending_skills": pending,
    }


def attempt_result(db: Session, attempt: TestAttempt) -> dict[str, Any]:
    summary = attempt_summary(db, attempt)
    rows = form_question_rows(db, attempt.form_id)
    answers = attempt.answers or {}
    details = []
    for row in rows:
        question = row.question
        answer = answers.get(question.question_no)
        is_correct = None
        if is_objective(question) and answer is not None:
            from .services.scoring import grade_answer

            is_correct = grade_answer(question.answer_key, answer)
        details.append(
            {
                "question_no": question.question_no,
                "position": row.position,
                "skill_type": question.skill_type,
                "prompt": question.prompt,
                "options": question.options or [],
                "points": _num(row.points),
                "answer": answer,
                "answer_key": question.answer_key,
                "is_correct": is_correct,
                "explanation": question.explanation,
                "content_type": question.content_type,
            }
        )
    summary["answers"] = details
    return summary
