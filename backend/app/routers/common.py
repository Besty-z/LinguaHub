from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..db import get_db
from ..models import ExerciseQuestion, Learner
from ..services.auth import token_claims

router = APIRouter(prefix="/api", tags=["学习者"])
bearer = HTTPBearer(auto_error=False)


def get_learner(
    db: Session = Depends(get_db),
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer),
) -> Learner:
    """Resolve a bearer-authenticated learner; retain demo access in development only."""

    if credentials:
        learner_id, auth_version = token_claims(credentials.credentials)
        learner = db.get(Learner, learner_id)
        if learner is None or learner.auth_version != auth_version:
            raise HTTPException(status_code=401, detail="登录已失效，请重新登录")
        return learner

    if settings.app_environment.lower() not in {"development", "dev", "test"}:
        raise HTTPException(status_code=401, detail="请先登录")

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
