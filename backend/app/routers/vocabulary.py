from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import String, case, cast, or_, select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import Learner, LearnerVocabulary, VocabularyEntry
from ..schemas import VocabularyOut, VocabularyStatusIn
from .common import get_learner

router = APIRouter(prefix="/api/vocabulary", tags=["词汇"])


def _vocabulary_payload(
    entry: VocabularyEntry, link: LearnerVocabulary | None
) -> dict:
    return {
        "vocabulary_no": entry.vocabulary_no,
        "lemma": entry.lemma,
        "phonetic": entry.phonetic,
        "part_of_speech": entry.part_of_speech,
        "definitions": entry.definitions or [],
        "examples": entry.examples or [],
        "source": entry.source,
        "exam_tracks": [item for item in (entry.exam_tracks or "").split(",") if item],
        "frequency": entry.frequency,
        "saved": link is not None,
        "status": link.status if link else None,
    }


def _get_entry(db: Session, vocabulary_no: str) -> VocabularyEntry:
    entry = db.execute(
        select(VocabularyEntry).where(VocabularyEntry.vocabulary_no == vocabulary_no)
    ).scalar_one_or_none()
    if entry is None:
        raise HTTPException(status_code=404, detail="单词不存在")
    return entry


def _get_link(
    db: Session, learner_id: int, vocabulary_id: int
) -> LearnerVocabulary | None:
    return db.execute(
        select(LearnerVocabulary).where(
            LearnerVocabulary.learner_id == learner_id,
            LearnerVocabulary.vocabulary_id == vocabulary_id,
        )
    ).scalar_one_or_none()


@router.get("/search", response_model=list[VocabularyOut], summary="单词查询")
def search_vocabulary(
    q: str | None = Query(default=None, max_length=60),
    exam: Literal["CET4", "CET6", "IELTS"] | None = Query(default=None),
    frequency: Literal["high", "medium", "low"] | None = Query(default=None),
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> list[dict]:
    stmt = select(VocabularyEntry)
    if exam:
        stmt = stmt.where(VocabularyEntry.exam_tracks.ilike(f"%{exam}%"))
    if frequency:
        # 词频只对考试词库有意义：未指定考试方向时也只返回带考试标签的词
        stmt = stmt.where(
            VocabularyEntry.exam_tracks != "", VocabularyEntry.frequency == frequency
        )
    keyword = (q or "").strip().lower()
    if keyword:
        like = f"%{keyword}%"
        prefix = f"{keyword}%"

        stmt = stmt.where(
            or_(
                VocabularyEntry.lemma.ilike(like),
                cast(VocabularyEntry.definitions, String).ilike(like),
            )
        )
        # 匹配度权重：完全匹配 > 前缀匹配 > lemma 包含 > 释义包含
        match_score = case(
            (VocabularyEntry.lemma.ilike(keyword), 100),                     # 完全匹配（大小写不敏感）
            (VocabularyEntry.lemma.ilike(prefix), 80),                       # 前缀匹配
            (VocabularyEntry.lemma.ilike(like), 60),                         # lemma 包含
            (cast(VocabularyEntry.definitions, String).ilike(like), 30),     # 释义包含
            else_=0,
        ).label("match_score")
        stmt = stmt.order_by(match_score.desc(), VocabularyEntry.lemma).limit(50)
    else:
        # 空查：按 lemma 字母序（保持队友原有行为）
        stmt = stmt.order_by(VocabularyEntry.lemma).limit(50)
    entries = list(db.execute(stmt).scalars())
    if not entries:
        return []
    links = {
        link.vocabulary_id: link
        for link in db.execute(
            select(LearnerVocabulary).where(
                LearnerVocabulary.learner_id == learner.id,
                LearnerVocabulary.vocabulary_id.in_([entry.id for entry in entries]),
            )
        ).scalars()
    }
    return [_vocabulary_payload(entry, links.get(entry.id)) for entry in entries]


@router.post(
    "/{vocabulary_no}/favorite", response_model=VocabularyOut, summary="收藏生词"
)
def favorite_vocabulary(
    vocabulary_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    entry = _get_entry(db, vocabulary_no)
    link = _get_link(db, learner.id, entry.id)
    if link is None:
        link = LearnerVocabulary(
            learner_id=learner.id, vocabulary_id=entry.id, status="new"
        )
        db.add(link)
        db.commit()
        db.refresh(link)
    return _vocabulary_payload(entry, link)


@router.delete(
    "/{vocabulary_no}/favorite", response_model=VocabularyOut, summary="取消收藏"
)
def unfavorite_vocabulary(
    vocabulary_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    entry = _get_entry(db, vocabulary_no)
    link = _get_link(db, learner.id, entry.id)
    if link is not None:
        db.delete(link)
        db.commit()
    return _vocabulary_payload(entry, None)


@router.get("/review", response_model=list[VocabularyOut], summary="生词复习列表")
def review_list(
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> list[dict]:
    rows = db.execute(
        select(VocabularyEntry, LearnerVocabulary)
        .join(LearnerVocabulary, LearnerVocabulary.vocabulary_id == VocabularyEntry.id)
        .where(LearnerVocabulary.learner_id == learner.id)
        .order_by(LearnerVocabulary.saved_at.desc())
    ).all()
    return [_vocabulary_payload(entry, link) for entry, link in rows]


@router.patch(
    "/review/{vocabulary_no}", response_model=VocabularyOut, summary="更新生词复习状态"
)
@router.post("/review/{vocabulary_no}", response_model=VocabularyOut, summary="小程序更新生词复习状态")
def update_review_status(
    vocabulary_no: str,
    payload: VocabularyStatusIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    entry = _get_entry(db, vocabulary_no)
    link = _get_link(db, learner.id, entry.id)
    if link is None:
        raise HTTPException(status_code=404, detail="该单词尚未收藏")
    link.status = payload.status
    db.commit()
    return _vocabulary_payload(entry, link)
