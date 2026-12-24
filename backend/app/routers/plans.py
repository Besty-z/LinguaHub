from datetime import date, timedelta
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Response, status
from sqlalchemy import delete, func, select
from sqlalchemy.orm import Session, selectinload

from ..constants import SCALE_BY_TRACK
from ..db import get_db
from ..models import (
    Learner,
    LearnerVocabulary,
    LearningPlan,
    MistakeRecord,
    PlanActivity,
)
from ..schemas import (
    PlanActivityCreateIn,
    PlanActivityOut,
    PlanActivityStatusIn,
    PlanCreateIn,
    PlanOut,
    PlanTrimTodayIn,
    PlanUpdateIn,
)
from ..services.numbering import next_business_no
from ..services.plan_generator import generate_activities, trim_today
from ..services.plan_tasks import TaskContext, activity_payload as build_activity_payload
from ..services.engagement import record_study_day
from .common import get_learner

router = APIRouter(prefix="/api", tags=["学习计划"])

SKILL_TO_API = {
    "listening": "LISTENING",
    "speaking": "SPEAKING",
    "reading": "READING",
    "writing": "WRITING",
    "vocabulary": "VOCABULARY",
}
SKILL_FROM_API = {value: key for key, value in SKILL_TO_API.items()}
STATUS_TO_API = {
    "draft": "Draft",
    "active": "Active",
    "paused": "Paused",
    "completed": "Completed",
    "cancelled": "Cancelled",
}


def _plan_payload(plan: LearningPlan) -> dict[str, Any]:
    return {
        "exam": plan.exam_track,
        "startLevel": plan.start_level,
        "targetScore": float(plan.target_score),
        "weeks": max(1, (plan.end_date - plan.start_date).days // 7),
        "dailyMinutes": plan.daily_minutes,
        "planNo": plan.plan_no,
        "status": STATUS_TO_API[plan.status],
        "createdAt": plan.created_at,
    }


def _owned_plan(
    db: Session, learner: Learner, plan_no: str, *, with_activities: bool = False
) -> LearningPlan:
    statement = select(LearningPlan).where(
        LearningPlan.plan_no == plan_no, LearningPlan.learner_id == learner.id
    )
    if with_activities:
        statement = statement.options(selectinload(LearningPlan.activities))
    plan = db.execute(statement).scalar_one_or_none()
    if plan is None:
        raise HTTPException(status_code=404, detail="学习计划不存在")
    return plan


def _activity_payload(
    activity: PlanActivity,
    db: Session,
    learner: Learner,
    plan: LearningPlan,
) -> dict[str, Any]:
    return build_activity_payload(db, learner, plan, activity)


def _trim_future(db: Session, plan: LearningPlan) -> None:
    """只清掉今天及以后、还没完成的排期，保留已完成的学习成果。"""
    db.execute(
        delete(PlanActivity).where(
            PlanActivity.plan_id == plan.id,
            PlanActivity.scheduled_date >= date.today(),
            PlanActivity.status.in_(("pending", "skipped")),
        )
    )
    db.flush()


def _plan_activity_rows(db: Session, plan: LearningPlan) -> list[PlanActivity]:
    return list(
        db.execute(
            select(PlanActivity)
            .where(PlanActivity.plan_id == plan.id)
            .order_by(PlanActivity.sort_order, PlanActivity.id)
        ).scalars()
    )


@router.get("/plans", response_model=list[PlanOut], summary="学习计划列表")
def list_plans(
    db: Session = Depends(get_db), learner: Learner = Depends(get_learner)
) -> list[dict[str, Any]]:
    plans = db.execute(
        select(LearningPlan)
        .where(LearningPlan.learner_id == learner.id)
        .order_by(LearningPlan.created_at.desc(), LearningPlan.id.desc())
    ).scalars()
    return [_plan_payload(plan) for plan in plans]


@router.get("/plans/{plan_no}", response_model=PlanOut, summary="学习计划详情")
def read_plan(
    plan_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict[str, Any]:
    return _plan_payload(_owned_plan(db, learner, plan_no))


@router.post(
    "/plans", response_model=PlanOut, status_code=status.HTTP_201_CREATED, summary="创建学习计划"
)
def create_plan(
    payload: PlanCreateIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict[str, Any]:
    start_date = date.today()
    plan = LearningPlan(
        plan_no=next_business_no(db, "PLN", start_date),
        learner_id=learner.id,
        exam_track=payload.exam,
        start_level=payload.startLevel.strip(),
        target_score=payload.targetScore,
        scale_id=SCALE_BY_TRACK[payload.exam],
        start_date=start_date,
        end_date=start_date + timedelta(weeks=payload.weeks),
        daily_minutes=payload.dailyMinutes,
        status="active",
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    generate_activities(db, plan)
    db.commit()
    return _plan_payload(plan)


@router.patch("/plans/{plan_no}", response_model=PlanOut, summary="修改学习计划")
@router.post("/plans/{plan_no}", response_model=PlanOut, summary="小程序修改学习计划")
def update_plan(
    plan_no: str,
    payload: PlanUpdateIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict[str, Any]:
    plan = _owned_plan(db, learner, plan_no)
    updates = payload.model_dump(exclude_unset=True)
    values = {
        "exam": updates.get("exam", plan.exam_track),
        "startLevel": updates.get("startLevel", plan.start_level),
        "targetScore": updates.get("targetScore", plan.target_score),
        "weeks": updates.get("weeks", max(1, (plan.end_date - plan.start_date).days // 7)),
        "dailyMinutes": updates.get("dailyMinutes", plan.daily_minutes),
    }
    validated = PlanCreateIn(**values)
    plan.exam_track = validated.exam
    plan.start_level = validated.startLevel.strip()
    plan.target_score = validated.targetScore
    plan.scale_id = SCALE_BY_TRACK[validated.exam]
    plan.daily_minutes = validated.dailyMinutes
    regenerate = "weeks" in updates or "exam" in updates or "dailyMinutes" in updates
    if "weeks" in updates:
        plan.end_date = plan.start_date + timedelta(weeks=validated.weeks)
    if "status" in updates and updates["status"] is not None:
        status_from_api = {value: key for key, value in STATUS_TO_API.items()}
        next_status = status_from_api[updates["status"]]
        allowed_transitions = {
            "draft": {"draft", "active", "cancelled"},
            "active": {"active", "paused", "completed", "cancelled"},
            "paused": {"paused", "active", "cancelled"},
            "completed": {"completed"},
            "cancelled": {"cancelled"},
        }
        if next_status not in allowed_transitions[plan.status]:
            raise HTTPException(status_code=409, detail="当前学习计划状态不允许此迁移")
        plan.status = next_status
    if regenerate:
        _trim_future(db, plan)
        generate_activities(db, plan, keep_existing=True)
    db.commit()
    db.refresh(plan)
    return _plan_payload(plan)


@router.delete(
    "/plans/{plan_no}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="删除学习计划",
)
def delete_plan(
    plan_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> Response:
    """删除本人计划及其排期；练习成绩等学习成果不受影响。"""
    plan = _owned_plan(db, learner, plan_no)
    db.execute(delete(PlanActivity).where(PlanActivity.plan_id == plan.id))
    db.delete(plan)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post("/plans/{plan_no}/generate", response_model=list[PlanActivityOut])
def regenerate_plan_activities(
    plan_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> list[dict[str, Any]]:
    """按当前计划输入重排未来任务，已完成的学习成果保留。"""
    plan = _owned_plan(db, learner, plan_no)
    _trim_future(db, plan)
    generate_activities(db, plan, keep_existing=True)
    db.commit()
    context = TaskContext(db, learner, plan)
    return [context.payload(activity) for activity in _plan_activity_rows(db, plan)]


@router.get("/plans/{plan_no}/activities", response_model=list[PlanActivityOut])
def list_activities(
    plan_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> list[dict[str, Any]]:
    plan = _owned_plan(db, learner, plan_no, with_activities=True)
    context = TaskContext(db, learner, plan)
    return [context.payload(activity) for activity in plan.activities]


@router.post(
    "/plans/{plan_no}/activities",
    response_model=PlanActivityOut,
    status_code=status.HTTP_201_CREATED,
)
def create_activity(
    plan_no: str,
    payload: PlanActivityCreateIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict[str, Any]:
    plan = _owned_plan(db, learner, plan_no)
    if payload.scheduledDate and not (plan.start_date <= payload.scheduledDate <= plan.end_date):
        raise HTTPException(status_code=422, detail="活动日期必须位于学习计划周期内")
    activity = PlanActivity(
        activity_no=next_business_no(db, "ACT", payload.scheduledDate or date.today()),
        plan_id=plan.id,
        title=payload.title.strip(),
        skill_type=SKILL_FROM_API[payload.skill],
        scheduled_date=payload.scheduledDate,
        sort_order=payload.sortOrder,
    )
    db.add(activity)
    db.commit()
    db.refresh(activity)
    return _activity_payload(activity, db, learner, plan)


@router.patch(
    "/plans/{plan_no}/activities/{activity_no}", response_model=PlanActivityOut
)
@router.post("/plans/{plan_no}/activities/{activity_no}", response_model=PlanActivityOut)
def update_activity(
    plan_no: str,
    activity_no: str,
    payload: PlanActivityStatusIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict[str, Any]:
    plan = _owned_plan(db, learner, plan_no)
    activity = db.execute(
        select(PlanActivity).where(
            PlanActivity.plan_id == plan.id, PlanActivity.activity_no == activity_no
        )
    ).scalar_one_or_none()
    if activity is None:
        raise HTTPException(status_code=404, detail="计划活动不存在")
    if payload.status is not None:
        activity.status = payload.status
        if payload.status == "skipped":
            activity.skip_reason = (payload.reason or "").strip() or "未填写原因"
        else:
            activity.skip_reason = None
        if payload.status == "completed":
            # 手动完成与真实练习区分：保留已有的 practice 来源，否则记为 manual
            if activity.completion_source is None:
                activity.completion_source = "manual"
        else:
            # 重新打开 / 跳过时清除完成与达标状态
            activity.completion_source = None
            activity.achieved = False
    if payload.title is not None:
        title = payload.title.strip()
        if not title:
            raise HTTPException(status_code=422, detail="学习内容标题不能为空")
        activity.title = title
    if payload.skill is not None:
        activity.skill_type = SKILL_FROM_API[payload.skill]
    if payload.scheduledDate is not None:
        # 顺延只要求不早于计划起始日，允许把逾期任务挪回今天
        if payload.scheduledDate < plan.start_date:
            raise HTTPException(status_code=422, detail="活动日期不能早于计划开始日期")
        if payload.scheduledDate > plan.end_date:
            raise HTTPException(status_code=422, detail="活动日期必须位于学习计划周期内")
        activity.scheduled_date = payload.scheduledDate
        if activity.status == "skipped":
            activity.status = "pending"
            activity.skip_reason = None
    if payload.status == "completed":
        record_study_day(
            db,
            learner.id,
            minutes=plan.daily_minutes,
            points=min(100, max(10, plan.daily_minutes // 3)),
            source="plan_activity",
        )
    db.commit()
    db.refresh(activity)
    return _activity_payload(activity, db, learner, plan)


@router.delete(
    "/plans/{plan_no}/activities/{activity_no}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="删除计划中的学习内容",
)
def delete_activity(
    plan_no: str,
    activity_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> Response:
    plan = _owned_plan(db, learner, plan_no)
    activity = db.execute(
        select(PlanActivity).where(
            PlanActivity.plan_id == plan.id, PlanActivity.activity_no == activity_no
        )
    ).scalar_one_or_none()
    if activity is None:
        raise HTTPException(status_code=404, detail="计划活动不存在")
    db.delete(activity)
    db.commit()
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.post(
    "/plans/{plan_no}/trim-today",
    summary="今天只有几分钟：保留最重要项，其余顺延",
)
def trim_today_activities(
    plan_no: str,
    payload: PlanTrimTodayIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict[str, Any]:
    plan = _owned_plan(db, learner, plan_no, with_activities=True)
    summary = trim_today(db, plan, payload.minutes)
    db.commit()
    return summary


@router.get("/overview", summary="学习总览")
def overview(
    db: Session = Depends(get_db), learner: Learner = Depends(get_learner)
) -> dict[str, Any]:
    plan = db.execute(
        select(LearningPlan)
        .where(LearningPlan.learner_id == learner.id, LearningPlan.status == "active")
        .order_by(LearningPlan.created_at.desc(), LearningPlan.id.desc())
        .options(selectinload(LearningPlan.activities))
    ).scalars().first()
    if plan is None:
        plan = db.execute(
            select(LearningPlan)
            .where(LearningPlan.learner_id == learner.id)
            .order_by(LearningPlan.created_at.desc(), LearningPlan.id.desc())
        ).scalars().first()

    today = date.today()
    today_tasks: list[dict[str, Any]] = []
    overdue_tasks: list[dict[str, Any]] = []
    next_task: dict[str, Any] | None = None
    review_hint: str | None = None
    if plan is not None:
        context = TaskContext(db, learner, plan)
        today_tasks = [
            context.payload(activity)
            for activity in plan.activities
            if activity.scheduled_date == today
        ]
        # 待补做：昨天及更早、还没做完的任务，最近 7 天内的收进来，避免无限堆积
        cutoff = today - timedelta(days=7)
        overdue_tasks = [
            context.payload(activity)
            for activity in sorted(
                (
                    activity
                    for activity in plan.activities
                    if activity.scheduled_date is not None
                    and cutoff <= activity.scheduled_date < today
                    and activity.status in ("pending", "in_progress")
                ),
                key=lambda activity: (activity.scheduled_date, activity.sort_order),
            )[:5]
        ]
        if today_tasks:
            next_task = next(
                (item for item in today_tasks if not item["done"]),
                today_tasks[0],
            )
        elif overdue_tasks:
            next_task = overdue_tasks[0]
        else:
            # 今天没有排期（计划已结束或刚建立）：给出最近的待完成任务，首页仍能回答“现在该做什么”
            pending = sorted(
                (item for item in plan.activities if item.status != "completed"),
                key=lambda item: (item.scheduled_date or date.max, item.sort_order),
            )
            if pending:
                next_task = context.payload(pending[0])
        # 做完不等于掌握：已完成但未达标的，明确提示去复习
        review_pending = [
            item
            for item in plan.activities
            if item.scheduled_date == today
            and item.status == "completed"
            and not item.achieved
        ]
        if review_pending:
            review_hint = (
                f"有 {len(review_pending)} 项已完成但未达标，建议先复习错题与生词"
            )
    mistake_count = db.execute(
        select(func.count(MistakeRecord.id)).where(
            MistakeRecord.learner_id == learner.id,
            MistakeRecord.status.in_(("new", "reviewing")),
        )
    ).scalar_one()
    vocabulary_count = db.execute(
        select(func.count(LearnerVocabulary.id)).where(
            LearnerVocabulary.learner_id == learner.id,
            LearnerVocabulary.status.in_(("new", "reviewing")),
        )
    ).scalar_one()
    skills = ("LISTENING", "SPEAKING", "READING", "WRITING", "VOCABULARY")
    return {
        "currentPlan": _plan_payload(plan) if plan else None,
        "todayTasks": today_tasks,
        "overdueTasks": overdue_tasks,
        "nextTask": next_task,
        "reviewHint": review_hint,
        "skillProgress": [{"skill": skill, "percent": 0} for skill in skills] if plan else [],
        "reviewCount": mistake_count + vocabulary_count,
    }
