import uuid
from datetime import datetime, timezone
from pathlib import Path

from fastapi import APIRouter, Depends, File, HTTPException, Query, UploadFile
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..config import settings
from ..constants import MISTAKE_SOURCES, MISTAKE_STATUSES, SKILLS
from ..db import get_db
from ..models import Learner, MistakeRecord, PracticeAttempt
from ..schemas import (
    MistakeOfflineIn,
    MistakeOut,
    MistakePhotoOut,
    MistakeRetryIn,
    MistakeRetryOut,
    MistakeUpdateIn,
)
from ..serializers import question_payload
from ..services.numbering import next_business_no
from ..services.scoring import grade_answer, is_objective
from .common import get_learner

router = APIRouter(prefix="/api/mistakes", tags=["错题复习"])

# 线下错题附件：常见图片或 PDF 文档，单个文件不超过 10MB
PHOTO_CONTENT_TYPES = {
    "image/jpeg": ".jpg",
    "image/png": ".png",
    "image/webp": ".webp",
    "application/pdf": ".pdf",
}
MAX_PHOTO_BYTES = 10 * 1024 * 1024
PHOTO_URL_PREFIX = "/media/"


def _get_mistake(db: Session, mistake_no: str, learner: Learner) -> MistakeRecord:
    mistake = db.execute(
        select(MistakeRecord).where(
            MistakeRecord.mistake_no == mistake_no,
            MistakeRecord.learner_id == learner.id,
        )
    ).scalar_one_or_none()
    if mistake is None:
        raise HTTPException(status_code=404, detail="错题记录不存在")
    return mistake


def _payload(mistake: MistakeRecord) -> dict:
    return {
        "mistake_no": mistake.mistake_no,
        "source": mistake.source or "online",
        "status": mistake.status,
        "wrong_count": mistake.wrong_count,
        "last_reviewed_at": mistake.last_reviewed_at,
        "created_at": mistake.created_at,
        "title": mistake.title,
        "skill_type": mistake.skill_type,
        "note": mistake.note,
        "photo_url": mistake.photo_url,
        "pinned": bool(mistake.pinned),
        "question": (
            question_payload(mistake.question, include_answer=True)
            if mistake.question is not None
            else None
        ),
    }


def _check_skill_type(value: str) -> str:
    if value not in SKILLS:
        raise HTTPException(status_code=400, detail="技能类型无效")
    return value


def _check_photo_url(value: str) -> str:
    if not value.startswith(PHOTO_URL_PREFIX) or ".." in value:
        raise HTTPException(status_code=400, detail="附件地址必须为站内地址")
    return value


@router.get("", response_model=list[MistakeOut], summary="错题列表")
def list_mistakes(
    status: str | None = Query(default=None),
    source: str | None = Query(default=None),
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> list[dict]:
    stmt = select(MistakeRecord).where(MistakeRecord.learner_id == learner.id)
    if status:
        if status not in MISTAKE_STATUSES:
            raise HTTPException(status_code=400, detail="错题状态无效")
        stmt = stmt.where(MistakeRecord.status == status)
    if source:
        if source not in MISTAKE_SOURCES:
            raise HTTPException(status_code=400, detail="错题来源无效")
        stmt = stmt.where(MistakeRecord.source == source)
    mistakes = list(
        db.execute(
            # 置顶优先，其次按创建时间倒序
            stmt.order_by(
                MistakeRecord.pinned.desc(),
                MistakeRecord.created_at.desc(),
                MistakeRecord.id.desc(),
            )
        ).scalars()
    )
    return [_payload(item) for item in mistakes]


@router.post(
    "/offline/photo", response_model=MistakePhotoOut, summary="上传线下错题附件（图片或 PDF）"
)
async def upload_offline_photo(
    file: UploadFile = File(...),
    learner: Learner = Depends(get_learner),
) -> dict:
    extension = PHOTO_CONTENT_TYPES.get((file.content_type or "").lower())
    if extension is None:
        raise HTTPException(status_code=400, detail="只支持 JPG、PNG、WEBP 图片或 PDF 文档")
    # 多读 1 字节用于判断是否超限，避免把超大文件全部读入内存
    content = await file.read(MAX_PHOTO_BYTES + 1)
    if len(content) > MAX_PHOTO_BYTES:
        raise HTTPException(status_code=400, detail="附件大小不能超过 10MB")
    if not content:
        raise HTTPException(status_code=400, detail="附件内容为空")

    directory = Path(settings.media_dir) / "mistakes"
    directory.mkdir(parents=True, exist_ok=True)
    # 文件名一律用随机 UUID，不使用用户上传的原始文件名
    filename = f"{uuid.uuid4().hex}{extension}"
    (directory / filename).write_bytes(content)
    return {"photo_url": f"{PHOTO_URL_PREFIX}mistakes/{filename}"}


@router.post("/offline", response_model=MistakeOut, summary="新建线下错题")
def create_offline_mistake(
    payload: MistakeOfflineIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    title = payload.title.strip()
    if not title:
        raise HTTPException(status_code=400, detail="请填写错题标题")
    skill_type = _check_skill_type(payload.skill_type)
    photo_url = _check_photo_url(payload.photo_url) if payload.photo_url else None
    mistake = MistakeRecord(
        mistake_no=next_business_no(db, "MIS"),
        learner_id=learner.id,
        question_id=None,
        source="offline",
        title=title,
        skill_type=skill_type,
        note=(payload.note or "").strip() or None,
        photo_url=photo_url,
        status="new",
        wrong_count=1,
    )
    db.add(mistake)
    db.commit()
    db.refresh(mistake)
    return _payload(mistake)


@router.get("/{mistake_no}", response_model=MistakeOut, summary="错题详情与解析")
def read_mistake(
    mistake_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    return _payload(_get_mistake(db, mistake_no, learner))


@router.post(
    "/{mistake_no}/retry", response_model=MistakeRetryOut, summary="错题重练"
)
def retry_mistake(
    mistake_no: str,
    payload: MistakeRetryIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    mistake = _get_mistake(db, mistake_no, learner)
    question = mistake.question
    if question is None:
        raise HTTPException(status_code=400, detail="线下错题没有线上原题，不能在线重练")
    if not is_objective(question):
        raise HTTPException(status_code=400, detail="主观题不能在此自动判分")
    is_correct = grade_answer(question.answer_key, payload.answer)
    attempt = PracticeAttempt(
        attempt_no=next_business_no(db, "PRA"),
        learner_id=learner.id,
        question_id=question.id,
        answer=payload.answer,
        is_correct=is_correct,
        score=question.score_value if is_correct else 0,
        status="graded",
    )
    db.add(attempt)
    mistake.last_reviewed_at = datetime.now(timezone.utc)
    if is_correct:
        # 答对后不自动移出：由学习者自行决定是否从错题复习移除，
        # 本次作答已写入 practice_attempts，历史记录保留。
        if mistake.status != "cleared":
            mistake.status = "reviewing"
    else:
        mistake.status = "reviewing"
        mistake.wrong_count += 1
    db.commit()
    return {
        "mistake_no": mistake.mistake_no,
        "status": mistake.status,
        "is_correct": is_correct,
        "answer_key": question.answer_key,
        "explanation": question.explanation,
        "message": "回答正确，可选择移出错题复习或继续保留" if is_correct else "仍未答对，继续保留在错题复习",
    }


@router.patch("/{mistake_no}", response_model=MistakeOut, summary="更新错题")
@router.post("/{mistake_no}", response_model=MistakeOut, summary="小程序更新错题")
def update_mistake(
    mistake_no: str,
    payload: MistakeUpdateIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    mistake = _get_mistake(db, mistake_no, learner)
    if payload.status:
        mistake.status = payload.status
    # 线上错题的题干来自题库，只允许改状态；线下错题可补全标题/技能/错因
    if mistake.source == "offline":
        if payload.title is not None:
            title = payload.title.strip()
            if not title:
                raise HTTPException(status_code=400, detail="请填写错题标题")
            mistake.title = title
        if payload.skill_type is not None:
            mistake.skill_type = _check_skill_type(payload.skill_type)
        if payload.note is not None:
            mistake.note = payload.note.strip() or None
        if payload.pinned is not None:
            mistake.pinned = payload.pinned
    elif payload.pinned is not None:
        raise HTTPException(status_code=400, detail="线上错题不能置顶")
    db.commit()
    db.refresh(mistake)
    return _payload(mistake)


@router.delete("/{mistake_no}", summary="删除线下错题")
def delete_mistake(
    mistake_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    mistake = _get_mistake(db, mistake_no, learner)
    if mistake.source != "offline":
        raise HTTPException(status_code=400, detail="线上错题不能手动删除")
    db.delete(mistake)
    db.commit()
    return {"mistake_no": mistake_no, "deleted": True}
