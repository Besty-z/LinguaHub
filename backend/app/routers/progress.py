from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..constants import EXAM_TRACKS, SCALE_BY_TRACK
from ..db import get_db
from ..models import AssessmentBlueprint, Learner, TestAttempt, TestForm
from ..schemas import ProgressOut
from ..serializers import attempt_summary
from ..services.scoring import compute_delta
from .common import get_learner

router = APIRouter(prefix="/api/progress", tags=["学习进展"])


def _latest_attempt(
    db: Session, learner: Learner, exam_track: str, phase: str
) -> TestAttempt | None:
    return db.execute(
        select(TestAttempt)
        .join(TestForm, TestForm.id == TestAttempt.form_id)
        .join(AssessmentBlueprint, AssessmentBlueprint.id == TestForm.blueprint_id)
        .where(
            TestAttempt.learner_id == learner.id,
            TestAttempt.phase == phase,
            TestAttempt.status == "graded",
            AssessmentBlueprint.exam_track == exam_track,
        )
        .order_by(TestAttempt.submitted_at.desc(), TestAttempt.id.desc())
    ).scalars().first()


def _progress_for(
    db: Session, learner: Learner, exam_track: str
) -> dict:
    pre_attempt = _latest_attempt(db, learner, exam_track, "pre")
    post_attempt = _latest_attempt(db, learner, exam_track, "post")
    pre = attempt_summary(db, pre_attempt) if pre_attempt else None
    post = attempt_summary(db, post_attempt) if post_attempt else None
    delta = compute_delta(pre, post) if pre and post else {"comparable": False, "reason": "missing_attempt", "skills": {}}
    pending = sorted(
        set((pre or {}).get("pending_skills", []))
        | set((post or {}).get("pending_skills", []))
    )
    if not pre or not post:
        notice = "前后测尚未齐备：完成前测与后测后才会计算分项变化。"
    else:
        notice = (
            "分项变化按“后测－前测”计算；口语与写作尚未接入评分，"
            "相关分项标注为待评分，不并入自动得分。"
        )
    return {
        "exam_track": exam_track,
        "scale_id": SCALE_BY_TRACK.get(exam_track, ""),
        "pre": pre,
        "post": post,
        "delta": delta,
        "pending_skills": pending,
        "notice": notice,
    }


@router.get("", response_model=ProgressOut, summary="按考试方向查看前后测分项变化")
def get_progress(
    exam_track: str = Query(...),
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    if exam_track not in EXAM_TRACKS:
        raise HTTPException(status_code=400, detail="考试方向无效")
    return _progress_for(db, learner, exam_track)


@router.get(
    "/overview",
    response_model=list[ProgressOut],
    summary="全部考试方向的前后测变化（四六级与雅思分开）",
)
def progress_overview(
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> list[dict]:
    return [_progress_for(db, learner, track) for track in EXAM_TRACKS]
