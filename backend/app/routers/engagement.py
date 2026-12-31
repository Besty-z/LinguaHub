from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Learner
from ..schemas import StudyCheckInIn
from ..services.engagement import engagement_summary, leaderboard, record_study_day, study_calendar
from .common import get_learner

router = APIRouter(prefix="/api/engagement", tags=["学习自律与排行榜"])


@router.get("", summary="查看自己的连续学习与打卡统计")
def read_engagement(db: Session = Depends(get_db), learner: Learner = Depends(get_learner)) -> dict:
    return engagement_summary(db, learner)


@router.post("/check-in", summary="今日学习打卡")
def check_in(payload: StudyCheckInIn, db: Session = Depends(get_db), learner: Learner = Depends(get_learner)) -> dict:
    record_study_day(db, learner.id, minutes=payload.minutes, points=min(100, max(10, payload.minutes // 3)), source="check_in")
    db.commit()
    return engagement_summary(db, learner)


@router.get("/leaderboard", summary="查看累计学习排行榜")
def read_leaderboard(limit: int = Query(default=20, ge=1, le=50), db: Session = Depends(get_db), learner: Learner = Depends(get_learner)) -> dict:
    return leaderboard(db, learner, limit)


@router.get("/calendar", summary="查看打卡日历")
def read_calendar(
    month: str | None = Query(default=None, pattern=r"^\d{4}-\d{2}$", description="月份，格式 YYYY-MM，默认当月"),
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    return study_calendar(db, learner, month)
