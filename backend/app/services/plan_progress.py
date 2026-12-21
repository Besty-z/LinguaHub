"""把真实练习结果回写到学习计划任务：提交练习即自动完成任务。

- 手动标记完成（manual）与真实练习完成（practice）分开记录；
- 做完不等于掌握：客观题答对、写作 AI 分达到阈值才标记 `achieved`；
- 低分也保留完成记录，同时该技能会进入错题复习，形成“做完 → 复习”的闭环。
"""

from datetime import date

from sqlalchemy import select
from sqlalchemy.orm import Session, selectinload

from ..models import Learner, LearningPlan, PlanActivity
from .engagement import record_study_day
from .plan_tasks import effective_minutes


def _active_plan(db: Session, learner_id: int) -> LearningPlan | None:
    statement = (
        select(LearningPlan)
        .where(LearningPlan.learner_id == learner_id, LearningPlan.status == "active")
        .order_by(LearningPlan.created_at.desc(), LearningPlan.id.desc())
        .options(selectinload(LearningPlan.activities))
    )
    plan = db.execute(statement).scalars().first()
    if plan is None:
        plan = db.execute(
            select(LearningPlan)
            .where(LearningPlan.learner_id == learner_id)
            .order_by(LearningPlan.created_at.desc(), LearningPlan.id.desc())
            .options(selectinload(LearningPlan.activities))
        ).scalars().first()
    return plan


def auto_complete_from_practice(
    db: Session,
    learner: Learner,
    skill_type: str,
    *,
    achieved: bool,
) -> PlanActivity | None:
    """按技能把练习结果落到今天的任务上；没有今天的任务则补最近的逾期任务。"""
    plan = _active_plan(db, learner.id)
    if plan is None:
        return None
    today = date.today()
    activities = [item for item in plan.activities if item.skill_type == skill_type]
    if not activities:
        return None

    todays = [item for item in activities if item.scheduled_date == today]
    target = next(
        (item for item in todays if item.status in ("pending", "in_progress")), None
    )
    if target is None:
        target = next((item for item in todays if item.status == "completed"), None)
    if target is None:
        earlier = sorted(
            (
                item
                for item in activities
                if item.scheduled_date is not None
                and item.scheduled_date < today
                and item.status in ("pending", "in_progress")
            ),
            key=lambda item: (item.scheduled_date, item.sort_order),
        )
        target = earlier[0] if earlier else None
    if target is None:
        return None

    if target.status != "completed":
        target.status = "completed"
        target.completion_source = "practice"
        target.skip_reason = None
        target.achieved = bool(achieved)
        minutes = effective_minutes(plan.daily_minutes, skill_type)
        record_study_day(
            db,
            learner.id,
            minutes=minutes,
            points=min(100, max(10, minutes // 3)),
            source="plan_activity",
        )
    else:
        # 已经完成（可能先手动完成、或先提交待评分）时，后续评分达标则升级
        target.completion_source = "practice"
        if achieved:
            target.achieved = True
    db.flush()
    return target
