import json

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session
from starlette.responses import StreamingResponse

from ..constants import DIFFICULTIES, EXAM_TRACKS, QUESTION_TYPES_BY_SKILL, SKILLS
from ..config import settings
from ..db import get_db
from ..models import (
    ExerciseQuestion,
    Learner,
    ListeningMark,
    MistakeRecord,
    PracticeAttempt,
    WritingAiScoreRecord,
)
from ..schemas import (
    ListeningDetailOut,
    ListeningMarkIn,
    ListeningMarksOut,
    PracticeResultOut,
    PracticeSubmitIn,
    QuestionOut,
    WritingAiScoreOut,
)
from ..serializers import question_payload
from ..services.listening import validate_segments
from ..services.numbering import next_business_no
from ..services.scoring import grade_answer, is_objective
from ..services.plan_progress import auto_complete_from_practice
from ..services import speaking_ai, writing_ai
from .common import get_learner, get_question

router = APIRouter(prefix="/api/practice", tags=["学习练习"])


def _score_event(event_type: str, data: dict) -> str:
    return f"data: {json.dumps({'type': event_type, **data}, ensure_ascii=False)}\n\n"


def _owned_writing_attempt(db: Session, learner: Learner, attempt_no: str) -> tuple[PracticeAttempt, ExerciseQuestion]:
    row = db.execute(
        select(PracticeAttempt, ExerciseQuestion)
        .join(ExerciseQuestion, PracticeAttempt.question_id == ExerciseQuestion.id)
        .where(PracticeAttempt.attempt_no == attempt_no, PracticeAttempt.learner_id == learner.id)
    ).first()
    if row is None:
        raise HTTPException(status_code=404, detail="写作练习记录不存在")
    attempt, question = row
    if question.skill_type != "writing" or question.content_type != "subjective":
        raise HTTPException(status_code=400, detail="该记录不是可评分的写作练习")
    if not (attempt.answer or "").strip():
        raise HTTPException(status_code=400, detail="作文内容为空，无法评分")
    return attempt, question


@router.get("/attempts/{attempt_no}/ai-scores", response_model=list[WritingAiScoreOut], summary="读取本人写作 AI 评分历史")
def list_writing_ai_scores(
    attempt_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> list[dict]:
    attempt, _ = _owned_writing_attempt(db, learner, attempt_no)
    records = list(
        db.execute(
            select(WritingAiScoreRecord)
            .where(WritingAiScoreRecord.attempt_id == attempt.id, WritingAiScoreRecord.learner_id == learner.id)
            .order_by(WritingAiScoreRecord.created_at.desc(), WritingAiScoreRecord.id.desc())
        ).scalars()
    )
    return [
        {
            "score_no": record.score_no,
            "attempt_no": attempt.attempt_no,
            "total_score": float(record.total_score),
            "max_score": float(record.max_score),
            "dimension_feedback": record.dimension_feedback,
            "strengths": record.strengths,
            "improvements": record.improvements,
            "model_id": record.model_id,
            "prompt_version": record.prompt_version,
            "created_at": record.created_at,
        }
        for record in records
    ]


@router.post("/attempts/{attempt_no}/ai-score", summary="生成写作练习 AI 形成性评分")
def score_writing_attempt(
    attempt_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> StreamingResponse:
    if not speaking_ai.configured():
        raise HTTPException(status_code=503, detail="AI 写作评分服务尚未配置，请联系管理员")
    attempt, question = _owned_writing_attempt(db, learner, attempt_no)
    messages = [
        {"role": "system", "content": writing_ai.scoring_prompt()},
        {"role": "user", "content": json.dumps({"题目": question.prompt, "作文": attempt.answer}, ensure_ascii=False)},
    ]

    async def generate():
        chunks: list[str] = []
        try:
            async for chunk in speaking_ai.stream_chat(messages):
                chunks.append(chunk)
                yield _score_event("delta", {"content": chunk})
            generated = writing_ai.parse_score("".join(chunks))
            result = writing_ai.result_payload(generated, question.score_value)
            record = WritingAiScoreRecord(
                score_no=next_business_no(db, "WRF"),
                attempt_id=attempt.id,
                learner_id=learner.id,
                question_id=question.id,
                total_score=result["total_score"],
                max_score=result["max_score"],
                dimension_feedback=result["dimension_feedback"],
                strengths=result["strengths"],
                improvements=result["improvements"],
                model_id=settings.llm_model,
                prompt_version=writing_ai.PROMPT_VERSION,
                status="valid",
            )
            db.add(record)
            maximum = float(result["max_score"]) or 1.0
            ratio = float(result["total_score"]) / maximum
            auto_complete_from_practice(
                db, learner, question.skill_type, achieved=ratio >= 0.6
            )
            db.commit()
            db.refresh(record)
            result.update({
                "score_no": record.score_no,
                "attempt_no": attempt.attempt_no,
                "model_id": record.model_id,
                "prompt_version": record.prompt_version,
                "created_at": record.created_at.isoformat(),
            })
            yield _score_event("complete", {"result": result})
        except Exception as exc:
            db.rollback()
            message = str(exc) if isinstance(exc, (RuntimeError, ValueError)) else "评分服务暂时不可用，请检查网络后重试"
            yield _score_event("error", {"message": message})

    return StreamingResponse(
        generate(),
        media_type="text/event-stream",
        headers={"Cache-Control": "no-cache", "X-Accel-Buffering": "no"},
    )


@router.get("/questions", response_model=list[QuestionOut], summary="按技能获取练习题目")
def list_questions(
    skill: str = Query(...),
    exam_track: str | None = Query(default=None),
    difficulty: str | None = Query(default=None),
    question_type: str | None = Query(default=None),
    db: Session = Depends(get_db),
) -> list[dict]:
    if skill not in SKILLS:
        raise HTTPException(status_code=400, detail="技能类别无效")
    if exam_track and exam_track not in EXAM_TRACKS:
        raise HTTPException(status_code=400, detail="考试方向无效")
    if difficulty and difficulty not in DIFFICULTIES:
        raise HTTPException(status_code=400, detail="难度无效")
    # 题型支持逗号分隔多值（如作文类的三种题型一起取）
    question_types = [item.strip() for item in (question_type or "").split(",") if item.strip()]
    allowed_types = QUESTION_TYPES_BY_SKILL.get(skill, ())
    if any(item not in allowed_types for item in question_types):
        raise HTTPException(status_code=400, detail="题型无效")
    stmt = select(ExerciseQuestion).where(ExerciseQuestion.skill_type == skill)
    if exam_track:
        stmt = stmt.where(ExerciseQuestion.exam_track == exam_track)
    if difficulty:
        stmt = stmt.where(ExerciseQuestion.difficulty == difficulty)
    if question_types:
        stmt = stmt.where(ExerciseQuestion.question_type.in_(question_types))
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
        # 主观题提交即视为“做完”，但暂不算达标（待评分 / 待 AI 反馈）
        auto_complete_from_practice(
            db, learner, question.skill_type, achieved=False
        )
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
            "message": (
                "作文已保存，可生成 AI 练习反馈。"
                if question.skill_type == "writing"
                else "已提交，等待评分；当前口语练习不提供自动评分。"
            ),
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

    # 做完即完成任务；答对记为达标，答错保留完成记录并进入错题复习
    auto_complete_from_practice(
        db, learner, question.skill_type, achieved=bool(is_correct)
    )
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


@router.get("/attempts/{attempt_no}/question", summary="查看某次作答对应的原题")
def attempt_question(
    attempt_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    row = db.execute(
        select(PracticeAttempt, ExerciseQuestion)
        .join(ExerciseQuestion, PracticeAttempt.question_id == ExerciseQuestion.id)
        .where(
            PracticeAttempt.attempt_no == attempt_no,
            PracticeAttempt.learner_id == learner.id,
        )
    ).first()
    if row is None:
        raise HTTPException(status_code=404, detail="作答记录不存在")
    attempt, question = row
    payload = question_payload(question, include_answer=True)
    payload.update(
        {
            "attempt_no": attempt.attempt_no,
            "answer": attempt.answer,
            "is_correct": attempt.is_correct,
            "submitted_at": attempt.submitted_at.isoformat(),
        }
    )
    return payload


@router.get("/attempts", summary="读取本人作答历史（含错题重练记录）")
def list_attempts(
    limit: int = Query(50, ge=1, le=200),
    skill_type: str | None = Query(None, description="按技能筛选，如 reading/writing/listening"),
    cleared_mistakes_only: bool = Query(
        False, description="只看已移出错题复习的题目"
    ),
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> list[dict]:
    query = (
        select(PracticeAttempt, ExerciseQuestion)
        .join(ExerciseQuestion, PracticeAttempt.question_id == ExerciseQuestion.id)
        .where(PracticeAttempt.learner_id == learner.id)
    )
    if skill_type:
        query = query.where(ExerciseQuestion.skill_type == skill_type)
    if cleared_mistakes_only:
        query = query.where(
            ExerciseQuestion.id.in_(
                select(MistakeRecord.question_id).where(
                    MistakeRecord.learner_id == learner.id,
                    MistakeRecord.status == "cleared",
                )
            )
        )
    rows = db.execute(
        query.order_by(PracticeAttempt.submitted_at.desc(), PracticeAttempt.id.desc()).limit(limit)
    ).all()
    return [
        {
            "attempt_no": attempt.attempt_no,
            "question_no": question.question_no,
            "skill_type": question.skill_type,
            "exam_track": question.exam_track,
            "prompt": question.prompt,
            "answer": attempt.answer,
            "is_correct": attempt.is_correct,
            "score": float(attempt.score) if attempt.score is not None else None,
            "status": attempt.status,
            "submitted_at": attempt.submitted_at.isoformat(),
        }
        for attempt, question in rows
    ]
