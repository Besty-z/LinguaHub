from calendar import monthrange
from datetime import date, timedelta
from typing import Any

from sqlalchemy import select
from sqlalchemy.orm import Session

from ..models import Learner, LearnerStudyDay
from .numbering import next_business_no


def record_study_day(
    db: Session,
    learner_id: int,
    *,
    study_date: date | None = None,
    minutes: int = 30,
    points: int = 10,
    source: str = "check_in",
) -> LearnerStudyDay:
    """Upsert today's record; repeated check-ins never create extra days."""
    day = study_date or date.today()
    existing = db.execute(
        select(LearnerStudyDay).where(
            LearnerStudyDay.learner_id == learner_id,
            LearnerStudyDay.study_date == day,
        )
    ).scalar_one_or_none()
    if existing is not None:
        existing.minutes = max(existing.minutes, minutes)
        existing.points = max(existing.points, points)
        if existing.source == "check_in" and source != "check_in":
            existing.source = source
        return existing
    record = LearnerStudyDay(
        study_day_no=next_business_no(db, "STD", day),
        learner_id=learner_id,
        study_date=day,
        minutes=minutes,
        points=points,
        source=source,
    )
    db.add(record)
    return record


def _streak(dates: set[date], today: date) -> int:
    if today not in dates:
        return 0
    count = 0
    cursor = today
    while cursor in dates:
        count += 1
        cursor -= timedelta(days=1)
    return count


def _longest_streak(dates: set[date]) -> int:
    longest = 0
    run = 0
    previous: date | None = None
    for current in sorted(dates):
        run = run + 1 if previous is not None and current == previous + timedelta(days=1) else 1
        longest = max(longest, run)
        previous = current
    return longest


def _summary(records: list[LearnerStudyDay], today: date) -> dict[str, Any]:
    dates = {record.study_date for record in records}
    return {
        "current_streak": _streak(dates, today),
        "longest_streak": _longest_streak(dates),
        "total_days": len(dates),
        "total_minutes": sum(record.minutes for record in records),
        "points": sum(record.points for record in records),
        "checked_in_today": today in dates,
        "last_study_date": max(dates) if dates else None,
    }


def engagement_summary(db: Session, learner: Learner) -> dict[str, Any]:
    records = db.execute(
        select(LearnerStudyDay)
        .where(LearnerStudyDay.learner_id == learner.id)
        .order_by(LearnerStudyDay.study_date.desc())
    ).scalars().all()
    return {"learner_no": learner.learner_no, "display_name": learner.display_name, **_summary(records, date.today())}


def study_calendar(db: Session, learner: Learner, month: str | None = None) -> dict[str, Any]:
    """返回指定月份（默认当月）的打卡日历数据，供小程序日历视图使用。"""
    today = date.today()
    if month:
        year, mon = (int(part) for part in month.split("-"))
    else:
        year, mon = today.year, today.month
    days_in_month = monthrange(year, mon)[1]
    first = date(year, mon, 1)
    last = date(year, mon, days_in_month)
    records = db.execute(
        select(LearnerStudyDay)
        .where(
            LearnerStudyDay.learner_id == learner.id,
            LearnerStudyDay.study_date >= first,
            LearnerStudyDay.study_date <= last,
        )
        .order_by(LearnerStudyDay.study_date)
    ).scalars().all()
    return {
        "month": f"{year:04d}-{mon:02d}",
        # 周日排第一列，方便前端直接按 7 列渲染
        "first_weekday": (first.weekday() + 1) % 7,
        "days_in_month": days_in_month,
        "today": today.isoformat(),
        "days": [
            {
                "date": record.study_date.isoformat(),
                "minutes": record.minutes,
                "points": record.points,
            }
            for record in records
        ],
    }


def leaderboard(db: Session, learner: Learner, limit: int = 20) -> dict[str, Any]:
    learners = db.execute(select(Learner).order_by(Learner.id)).scalars().all()
    records = db.execute(select(LearnerStudyDay).order_by(LearnerStudyDay.study_date)).scalars().all()
    by_learner: dict[int, list[LearnerStudyDay]] = {}
    for record in records:
        by_learner.setdefault(record.learner_id, []).append(record)
    today = date.today()
    ranked: list[dict[str, Any]] = []
    for item in learners:
        summary = _summary(by_learner.get(item.id, []), today)
        if summary["total_days"] or item.id == learner.id:
            ranked.append({"learner_no": item.learner_no, "display_name": item.display_name, **summary})
    ranked.sort(key=lambda item: (-item["current_streak"], -item["total_days"], -item["points"], item["learner_no"]))
    for index, item in enumerate(ranked, start=1):
        item["rank"] = index
        item["is_me"] = item["learner_no"] == learner.learner_no
    me = next(item for item in ranked if item["is_me"])
    return {
        "period": "all_time",
        "period_label": "累计学习",
        "entries": ranked[:limit],
        "my_rank": me["rank"],
        "notice": "排行榜按当前连续天数、累计学习天数和积分排序；只展示昵称与学习者编号。",
    }
