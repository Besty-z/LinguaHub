from datetime import timedelta

from sqlalchemy.orm import Session

from .numbering import next_business_no
from ..models import LearningPlan, PlanActivity

SKILLS = ("listening", "speaking", "reading", "writing", "vocabulary")
TASKS = {
    "listening": "听力精听与错题复盘",
    "speaking": "口语跟读与话题表达",
    "reading": "阅读限时训练",
    "writing": "写作结构与句型训练",
    "vocabulary": "核心词汇学习与复习",
}


def generate_activities(db: Session, plan: LearningPlan) -> list[PlanActivity]:
    """Create a deterministic weekly plan from the learner's plan inputs."""
    activities: list[PlanActivity] = []
    for week in range(max(1, (plan.end_date - plan.start_date).days // 7)):
        for offset, skill in enumerate(SKILLS):
            scheduled = plan.start_date + timedelta(days=week * 7 + offset)
            if scheduled > plan.end_date:
                continue
            activity = PlanActivity(
                activity_no=next_business_no(db, "ACT", scheduled),
                plan_id=plan.id,
                title=f"第{week + 1}周：{TASKS[skill]}",
                skill_type=skill,
                scheduled_date=scheduled,
                sort_order=week * 10 + offset,
            )
            db.add(activity)
            activities.append(activity)
    return activities
