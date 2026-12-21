"""按“可用分钟数 + 薄弱技能 + 到期复习”生成每日可执行任务。

旧的实现固定按听说读写词汇轮换、每周只排 5 条，忽略了学习者每天能投入多少时间、
哪个专项错题更多、哪些词已到期需要复习。这里改为：

1. 每天的任务数量与总时长受 `daily_minutes` 约束，单项耗时复用 `plan_tasks`;
2. 技能优先级 = 错题多的技能（薄弱）> 到期复习（生词到期 / 错题待消化）> 固定轮换；
3. 预算能排下两项以上时按天轮转起点，避免高预算时天天都是同一批技能。
"""

from datetime import date, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from .numbering import next_business_no
from .plan_tasks import effective_minutes
from ..models import (
    ExerciseQuestion,
    LearnerVocabulary,
    LearningPlan,
    MistakeRecord,
    PlanActivity,
    now,
)

SKILLS = ("listening", "speaking", "reading", "writing", "vocabulary")
TASKS = {
    "listening": "听力精听与错题复盘",
    "speaking": "口语跟读与话题表达",
    "reading": "阅读限时训练",
    "writing": "写作结构与句型训练",
    "vocabulary": "核心词汇学习与复习",
}
# 每周安排 5 个学习日（相对计划起始日的前 5 天），其余 2 天留作机动
STUDY_OFFSETS = (0, 1, 2, 3, 4)
MAX_TASKS_PER_DAY = 4


def _mistake_counts(db: Session, learner_id: int) -> dict[str, int]:
    rows = db.execute(
        select(ExerciseQuestion.skill_type, func.count(MistakeRecord.id))
        .join(ExerciseQuestion, MistakeRecord.question_id == ExerciseQuestion.id)
        .where(
            MistakeRecord.learner_id == learner_id,
            MistakeRecord.status.in_(("new", "reviewing")),
        )
        .group_by(ExerciseQuestion.skill_type)
    ).all()
    return {skill: int(count) for skill, count in rows if skill in SKILLS}


def _due_word_count(db: Session, learner_id: int) -> int:
    return db.execute(
        select(func.count(LearnerVocabulary.id)).where(
            LearnerVocabulary.learner_id == learner_id,
            LearnerVocabulary.status.in_(("new", "reviewing")),
            LearnerVocabulary.next_review_at.is_not(None),
            LearnerVocabulary.next_review_at <= now(),
        )
    ).scalar_one()


def _priority_order(db: Session, plan: LearningPlan) -> list[str]:
    """薄弱技能在前，其次到期复习，最后按固定轮换补齐。"""
    counts = _mistake_counts(db, plan.learner_id)
    weak = sorted(
        (skill for skill in SKILLS if counts.get(skill)),
        key=lambda skill: (-counts[skill], SKILLS.index(skill)),
    )
    order = list(weak)
    if _due_word_count(db, plan.learner_id) and "vocabulary" not in order:
        order.append("vocabulary")
    for skill in SKILLS:
        if skill not in order:
            order.append(skill)
    return order


def _fill_day(order: list[str], daily_minutes: int) -> list[str]:
    picks: list[str] = []
    budget = daily_minutes
    for skill in order:
        minutes = effective_minutes(daily_minutes, skill)
        if picks and minutes > budget:
            continue
        picks.append(skill)
        budget -= minutes
        if len(picks) >= MAX_TASKS_PER_DAY:
            break
    return picks


def _compose_day(order: list[str], daily_minutes: int, day_index: int) -> list[str]:
    picks = _fill_day(order, daily_minutes)
    # 预算够排两项以上时按天轮转起点，让不同技能轮流出现在一天的开头
    if len(picks) >= 2 and day_index:
        shift = day_index % len(order)
        picks = _fill_day(order[shift:] + order[:shift], daily_minutes)
    return picks


def _existing_pairs(db: Session, plan: LearningPlan) -> set[tuple]:
    rows = db.execute(
        select(PlanActivity.scheduled_date, PlanActivity.skill_type).where(
            PlanActivity.plan_id == plan.id
        )
    ).all()
    return {(scheduled, skill) for scheduled, skill in rows}


def generate_activities(
    db: Session, plan: LearningPlan, *, keep_existing: bool = False
) -> list[PlanActivity]:
    """按计划输入生成每日任务；`keep_existing` 时跳过已有的（日期, 技能）。"""
    existing = _existing_pairs(db, plan) if keep_existing else set()
    order = _priority_order(db, plan)
    total_weeks = max(1, (plan.end_date - plan.start_date).days // 7)

    activities: list[PlanActivity] = []
    for week in range(total_weeks):
        for offset in STUDY_OFFSETS:
            day_index = week * 7 + offset
            scheduled = plan.start_date + timedelta(days=day_index)
            if scheduled > plan.end_date:
                continue
            for index, skill in enumerate(
                _compose_day(order, plan.daily_minutes, day_index)
            ):
                if (scheduled, skill) in existing:
                    continue
                activity = PlanActivity(
                    activity_no=next_business_no(db, "ACT", scheduled),
                    plan_id=plan.id,
                    title=f"第{week + 1}周：{TASKS[skill]}",
                    skill_type=skill,
                    scheduled_date=scheduled,
                    sort_order=week * 100 + offset * 10 + index,
                )
                db.add(activity)
                activities.append(activity)
    return activities


def trim_today(db: Session, plan: LearningPlan, minutes: int) -> dict:
    """“今天只有 N 分钟”：保留最重要的一两项，其余顺延到后面有容量的日期。

    - 重要度：进行中 > 薄弱技能 > 固定轮换；
    - 至少保留 1 项，避免用户以为计划被清空；
    - 剩余任务按未来每天的剩余时长与上限分散，排不进则跳过并记录原因。
    """
    today = date.today()
    pending = [
        activity
        for activity in plan.activities
        if activity.scheduled_date == today
        and activity.status in ("pending", "in_progress")
    ]
    if not pending:
        return {"minutes": minutes, "kept": 0, "postponed": 0, "skipped": 0, "keptIds": []}

    order = _priority_order(db, plan)
    rank = {skill: index for index, skill in enumerate(order)}
    ranked = sorted(
        pending,
        key=lambda activity: (
            0 if activity.status == "in_progress" else 1,
            rank.get(activity.skill_type, len(rank)),
            activity.sort_order,
        ),
    )

    kept: list[PlanActivity] = []
    used = 0
    for activity in ranked:
        cost = effective_minutes(plan.daily_minutes, activity.skill_type)
        if not kept or used + cost <= minutes:
            kept.append(activity)
            used += cost
    keep_ids = {activity.id for activity in kept}
    rest = [activity for activity in ranked if activity.id not in keep_ids]

    load_minutes: dict[date, int] = {}
    load_count: dict[date, int] = {}
    for activity in plan.activities:
        if (
            activity.scheduled_date is not None
            and activity.scheduled_date > today
            and activity.status in ("pending", "in_progress")
        ):
            cost = effective_minutes(plan.daily_minutes, activity.skill_type)
            load_minutes[activity.scheduled_date] = (
                load_minutes.get(activity.scheduled_date, 0) + cost
            )
            load_count[activity.scheduled_date] = (
                load_count.get(activity.scheduled_date, 0) + 1
            )

    days = [
        today + timedelta(days=offset)
        for offset in range(1, (plan.end_date - today).days + 1)
    ]
    postponed = 0
    skipped = 0
    for activity in rest:
        cost = effective_minutes(plan.daily_minutes, activity.skill_type)
        target = next(
            (
                day
                for day in days
                if load_count.get(day, 0) < MAX_TASKS_PER_DAY
                and load_minutes.get(day, 0) + cost <= plan.daily_minutes
            ),
            None,
        )
        if target is None:
            activity.status = "skipped"
            activity.skip_reason = "计划周期已结束，未能顺延"
            skipped += 1
        else:
            activity.scheduled_date = target
            load_count[target] = load_count.get(target, 0) + 1
            load_minutes[target] = load_minutes.get(target, 0) + cost
            postponed += 1

    db.flush()
    return {
        "minutes": minutes,
        "kept": len(kept),
        "postponed": postponed,
        "skipped": skipped,
        "keptIds": [activity.activity_no for activity in kept],
    }
