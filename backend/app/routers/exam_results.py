from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..constants import EXAM_TRACKS, SCALE_BY_TRACK
from ..db import get_db
from ..models import ExternalExamResult, Learner
from ..schemas import ExternalExamResultIn, ExternalExamResultOut
from ..services.numbering import next_business_no
from .common import get_learner

router = APIRouter(prefix="/api/exam-results", tags=["外部考试成绩"])

SCALE_MAX = {"CET4": 710, "CET6": 710, "IELTS": 9}


@router.get("", response_model=list[ExternalExamResultOut], summary="外部考试成绩列表")
def list_results(
    db: Session = Depends(get_db), learner: Learner = Depends(get_learner)
) -> list[ExternalExamResult]:
    return list(
        db.execute(
            select(ExternalExamResult)
            .where(ExternalExamResult.learner_id == learner.id)
            .order_by(ExternalExamResult.exam_date.desc())
        ).scalars()
    )


@router.post("", response_model=ExternalExamResultOut, summary="录入外部考试成绩")
def create_result(
    payload: ExternalExamResultIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> ExternalExamResult:
    if payload.exam_track not in EXAM_TRACKS:
        raise HTTPException(status_code=400, detail="考试方向无效")
    if payload.total_score > SCALE_MAX[payload.exam_track]:
        raise HTTPException(status_code=400, detail="成绩超出该考试量尺上限")
    result = ExternalExamResult(
        result_no=next_business_no(db, "EXR"),
        learner_id=learner.id,
        exam_track=payload.exam_track,
        exam_date=payload.exam_date,
        total_score=payload.total_score,
        scale_id=SCALE_BY_TRACK[payload.exam_track],
        evidence_ref=payload.evidence_ref,
        note=payload.note,
    )
    db.add(result)
    db.commit()
    db.refresh(result)
    return result


@router.delete("/{result_no}", summary="删除外部考试成绩")
def delete_result(
    result_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict[str, str]:
    result = db.execute(
        select(ExternalExamResult).where(
            ExternalExamResult.result_no == result_no,
            ExternalExamResult.learner_id == learner.id,
        )
    ).scalar_one_or_none()
    if result is None:
        raise HTTPException(status_code=404, detail="成绩记录不存在")
    db.delete(result)
    db.commit()
    return {"message": "已删除"}
