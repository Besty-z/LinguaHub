from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..constants import MISTAKE_STATUSES
from ..db import get_db
from ..models import Learner, MistakeRecord, PracticeAttempt
from ..schemas import (
    MistakeOut,
    MistakeRetryIn,
    MistakeRetryOut,
    MistakeStatusIn,
)
from ..serializers import question_payload
from ..services.numbering import next_business_no
from ..services.scoring import grade_answer, is_objective
from .common import get_learner

router = APIRouter(prefix="/api/mistakes", tags=["错题复习"])


def _get_mistake(db: Session, mistake_no: str, learner: Learner) -> MistakeRecord:
    mistake = db.execute(
        select(MistakeRecord).where(
            MistakeRecord.mistake_no == mistake_no,
            MistakeRecord.learner_id == learner.id,
        )
    ).scalar_one_or_none()
    if mistake is None:
        raise HTTPException(status_code=404, detail="错题记录不存在")
    return mistake


def _payload(mistake: MistakeRecord) -> dict:
    return {
        "mistake_no": mistake.mistake_no,
        "status": mistake.status,
        "wrong_count": mistake.wrong_count,
        "last_reviewed_at": mistake.last_reviewed_at,
        "created_at": mistake.created_at,
        "question": question_payload(mistake.question, include_answer=True),
    }


@router.get("", response_model=list[MistakeOut], summary="错题列表")
def list_mistakes(
    status: str | None = Query(default=None),
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> list[dict]:
    stmt = select(MistakeRecord).where(MistakeRecord.learner_id == learner.id)
    if status:
        if status not in MISTAKE_STATUSES:
            raise HTTPException(status_code=400, detail="错题状态无效")
        stmt = stmt.where(MistakeRecord.status == status)
    mistakes = list(
        db.execute(stmt.order_by(MistakeRecord.created_at.desc())).scalars()
    )
    return [_payload(item) for item in mistakes]


@router.get("/{mistake_no}", response_model=MistakeOut, summary="错题详情与解析")
def read_mistake(
    mistake_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    return _payload(_get_mistake(db, mistake_no, learner))


@router.post(
    "/{mistake_no}/retry", response_model=MistakeRetryOut, summary="错题重练"
)
def retry_mistake(
    mistake_no: str,
    payload: MistakeRetryIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    mistake = _get_mistake(db, mistake_no, learner)
    question = mistake.question
    if not is_objective(question):
        raise HTTPException(status_code=400, detail="主观题不能在此自动判分")
    is_correct = grade_answer(question.answer_key, payload.answer)
    attempt = PracticeAttempt(
        attempt_no=next_business_no(db, "PRA"),
        learner_id=learner.id,
        question_id=question.id,
        answer=payload.answer,
        is_correct=is_correct,
        score=question.score_value if is_correct else 0,
        status="graded",
    )
    db.add(attempt)
    mistake.last_reviewed_at = datetime.now(timezone.utc)
    if is_correct:
        # 答对后不自动移出：由学习者自行决定是否从错题复习移除，
        # 本次作答已写入 practice_attempts，历史记录保留。
        if mistake.status != "cleared":
            mistake.status = "reviewing"
    else:
        mistake.status = "reviewing"
        mistake.wrong_count += 1
    db.commit()
    return {
        "mistake_no": mistake.mistake_no,
        "status": mistake.status,
        "is_correct": is_correct,
        "answer_key": question.answer_key,
        "explanation": question.explanation,
        "message": "回答正确，可选择移出错题复习或继续保留" if is_correct else "仍未答对，继续保留在错题复习",
    }


@router.patch("/{mistake_no}", response_model=MistakeOut, summary="更新错题状态")
@router.post("/{mistake_no}", response_model=MistakeOut, summary="小程序更新错题状态")
def update_mistake_status(
    mistake_no: str,
    payload: MistakeStatusIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    mistake = _get_mistake(db, mistake_no, learner)
    mistake.status = payload.status
    db.commit()
    db.refresh(mistake)
    return _payload(mistake)
