from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..models import ExerciseQuestion, Learner

router = APIRouter(prefix="/api", tags=["学习者"])


def get_learner(db: Session = Depends(get_db)) -> Learner:
    """第一版未接入登录，按配置返回演示学习者。"""

    learner = db.execute(
        select(Learner).where(Learner.learner_no == settings.demo_learner_no)
    ).scalar_one_or_none()
    if learner is None:
        raise HTTPException(status_code=404, detail="演示学习者不存在，请先执行种子脚本")
    return learner


def get_question(db: Session, question_no: str) -> ExerciseQuestion:
    question = db.execute(
        select(ExerciseQuestion).where(ExerciseQuestion.question_no == question_no)
    ).scalar_one_or_none()
    if question is None:
        raise HTTPException(status_code=404, detail="题目不存在或已下线")
    return question


@router.get("/me", summary="当前演示学习者")
def read_me(learner: Learner = Depends(get_learner)) -> dict[str, str]:
    return {"learner_no": learner.learner_no, "display_name": learner.display_name}


@router.get("/health", summary="健康检查")
def health() -> dict[str, str]:
    return {"status": "ok"}
