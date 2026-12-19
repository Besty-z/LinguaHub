from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..constants import EXAM_TRACKS, SKILLS
from ..db import get_db
from ..models import (
    ExerciseQuestion,
    Learner,
    ListeningMark,
    MistakeRecord,
    PracticeAttempt,
)
from ..schemas import (
    ListeningDetailOut,
    ListeningMarkIn,
    ListeningMarksOut,
    PracticeResultOut,
    PracticeSubmitIn,
    QuestionOut,
)
from ..serializers import question_payload
from ..services.listening import validate_segments
from ..services.numbering import next_business_no
from ..services.scoring import grade_answer, is_objective
from .common import get_learner, get_question

router = APIRouter(prefix="/api/practice", tags=["学习练习"])


@router.get("/questions", response_model=list[QuestionOut], summary="按技能获取练习题目")
def list_questions(
    skill: str = Query(...),
    exam_track: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[dict]:
    if skill not in SKILLS:
        raise HTTPException(status_code=400, detail="技能类别无效")
    if exam_track and exam_track not in EXAM_TRACKS:
        raise HTTPException(status_code=400, detail="考试方向无效")
    stmt = select(ExerciseQuestion).where(ExerciseQuestion.skill_type == skill)
    if exam_track:
        stmt = stmt.where(ExerciseQuestion.exam_track == exam_track)
    questions = list(db.execute(stmt.order_by(ExerciseQuestion.question_no)).scalars())
    for question in questions:
        if question.segments:
            validate_segments(question.segments)
    return [question_payload(item) for item in questions]


@router.get("/questions/{question_no}", response_model=QuestionOut, summary="题目详情")
def read_question(question_no: str, db: Session = Depends(get_db)) -> dict:
    return question_payload(get_question(db, question_no))


@router.post(
    "/questions/{question_no}/attempts",
    response_model=PracticeResultOut,
    summary="提交练习答案（客观题判分、主观题待评分）",
)
def submit_attempt(
    question_no: str,
    payload: PracticeSubmitIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    question = get_question(db, question_no)
    attempt = PracticeAttempt(
        attempt_no=next_business_no(db, "PRA"),
        learner_id=learner.id,
        question_id=question.id,
        answer=payload.answer,
    )

    if not is_objective(question):
        attempt.status = "pending_review"
        db.add(attempt)
        db.commit()
        return {
            "attempt_no": attempt.attempt_no,
            "question_no": question.question_no,
            "status": attempt.status,
            "is_correct": None,
            "score": None,
            "score_value": float(question.score_value),
            "answer_key": None,
            "explanation": None,
            "mistake_no": None,
            "message": "已提交，等待评分；系统当前未接入自动评分，不显示自动得分。",
        }

    is_correct = grade_answer(question.answer_key, payload.answer)
    attempt.is_correct = is_correct
    attempt.score = question.score_value if is_correct else 0
    attempt.status = "graded"
    db.add(attempt)

    mistake_no: str | None = None
    if not is_correct:
        mistake = db.execute(
            select(MistakeRecord).where(
                MistakeRecord.learner_id == learner.id,
                MistakeRecord.question_id == question.id,
            )
        ).scalar_one_or_none()
        if mistake is None:
            mistake = MistakeRecord(
                mistake_no=next_business_no(db, "MIS"),
                learner_id=learner.id,
                question_id=question.id,
                status="new",
                wrong_count=1,
            )
            db.add(mistake)
        else:
            mistake.wrong_count += 1
            mistake.status = "reviewing"
        db.flush()
        mistake_no = mistake.mistake_no

    db.commit()
    return {
        "attempt_no": attempt.attempt_no,
        "question_no": question.question_no,
        "status": attempt.status,
        "is_correct": is_correct,
        "score": float(attempt.score),
        "score_value": float(question.score_value),
        "answer_key": question.answer_key,
        "explanation": question.explanation,
        "mistake_no": mistake_no,
        "message": "回答正确" if is_correct else "回答错误，已加入错题复习",
    }


def _marks_payload(db: Session, learner: Learner, question_id: int) -> dict:
    marks = list(
        db.execute(
            select(ListeningMark)
            .where(
                ListeningMark.learner_id == learner.id,
                ListeningMark.question_id == question_id,
            )
            .order_by(ListeningMark.segment_position)
        ).scalars()
    )
    return {
        "marked_positions": [mark.segment_position for mark in marks],
        "marks": [
            {
                "segment_position": mark.segment_position,
                "note": mark.note,
                "marked_at": mark.marked_at,
            }
            for mark in marks
        ],
    }


@router.get(
    "/listening/{question_no}",
    response_model=ListeningDetailOut,
    summary="逐句精听：题目、句段与已标记问题句",
)
def listening_detail(
    question_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    question = get_question(db, question_no)
    if question.skill_type != "listening":
        raise HTTPException(status_code=400, detail="该题目不是听力题")
    validate_segments(question.segments, audio_duration_ms=None)
    return {
        "question": question_payload(question),
        **_marks_payload(db, learner, question.id),
    }


@router.post(
    "/listening/{question_no}/marks",
    response_model=ListeningMarksOut,
    summary="标记/取消标记问题句",
)
def toggle_listening_mark(
    question_no: str,
    payload: ListeningMarkIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    question = get_question(db, question_no)
    positions = {segment["position"] for segment in question.segments or []}
    if payload.segment_position not in positions:
        raise HTTPException(status_code=400, detail="句段序号不存在")
    existing = db.execute(
        select(ListeningMark).where(
            ListeningMark.learner_id == learner.id,
            ListeningMark.question_id == question.id,
            ListeningMark.segment_position == payload.segment_position,
        )
    ).scalar_one_or_none()
    if payload.marked:
        if existing is None:
            db.add(
                ListeningMark(
                    learner_id=learner.id,
                    question_id=question.id,
                    segment_position=payload.segment_position,
                    note=payload.note,
                )
            )
        else:
            existing.note = payload.note
    elif existing is not None:
        db.delete(existing)
    db.commit()
    return {"question_no": question.question_no, **_marks_payload(db, learner, question.id)}
