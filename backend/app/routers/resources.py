from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import or_, select
from sqlalchemy.orm import Session

from ..constants import EXAM_TRACKS, SKILLS
from ..db import get_db
from ..models import ExerciseQuestion, Resource
from ..schemas import QuestionOut, ResourceOut
from ..serializers import count_questions, question_payload, resource_payload
from .common import get_learner  # noqa: F401  确保演示学习者存在

router = APIRouter(prefix="/api/resources", tags=["学习资料"])


@router.get("", response_model=list[ResourceOut], summary="资料目录（按考试/技能/水平/关键词筛选）")
def list_resources(
    exam_track: str | None = Query(default=None),
    skill: str | None = Query(default=None),
    level: str | None = Query(default=None),
    q: str | None = Query(default=None, max_length=60),
    db: Session = Depends(get_db),
) -> list[dict]:
    stmt = select(Resource).where(
        Resource.permission_status.in_(("verified", "published"))
    )
    if exam_track:
        if exam_track not in EXAM_TRACKS:
            raise HTTPException(status_code=400, detail="考试方向无效")
        stmt = stmt.where(Resource.exam_tracks.contains([exam_track]))
    if skill:
        if skill not in SKILLS:
            raise HTTPException(status_code=400, detail="技能类别无效")
        stmt = stmt.where(Resource.skill_types.contains([skill]))
    if level:
        stmt = stmt.where(Resource.level_range.ilike(f"%{level}%"))
    if q:
        keyword = f"%{q.strip()}%"
        stmt = stmt.where(
            or_(
                Resource.title.ilike(keyword),
                Resource.summary.ilike(keyword),
                Resource.source_name.ilike(keyword),
            )
        )
    resources = list(db.execute(stmt.order_by(Resource.resource_no)).scalars())
    return [
        resource_payload(resource, count_questions(db, resource.id))
        for resource in resources
    ]


@router.get("/{resource_no}", summary="资料详情（含来源与使用条件）")
def get_resource(
    resource_no: str, db: Session = Depends(get_db)
) -> dict:
    resource = db.execute(
        select(Resource).where(Resource.resource_no == resource_no)
    ).scalar_one_or_none()
    if resource is None:
        raise HTTPException(status_code=404, detail="资料不存在或已下架")
    questions = list(
        db.execute(
            select(ExerciseQuestion)
            .where(ExerciseQuestion.resource_id == resource.id)
            .order_by(ExerciseQuestion.question_no)
        ).scalars()
    )
    payload = resource_payload(resource, len(questions))
    payload["questions"] = [question_payload(item) for item in questions]
    return payload
