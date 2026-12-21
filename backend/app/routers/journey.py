from copy import deepcopy
from datetime import datetime, timedelta, timezone
from typing import Literal
from uuid import uuid4

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..db import get_db
from ..models import JourneyRun, Learner
from ..services.journey import SCENES, expected, grade, question, ratio, tasks, window
from .common import get_learner

router = APIRouter(prefix="/api/journey", tags=["情境闯关"])


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class StartInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    scene_no: str = Field(max_length=24)


class AnswerInput(BaseModel):
    model_config = ConfigDict(extra="forbid")
    index: int = Field(ge=0, le=100)
    answer: str = Field(min_length=1, max_length=300)


def owned(db: Session, no: str, learner: Learner, lock=False) -> JourneyRun:
    stmt = select(JourneyRun).where(JourneyRun.run_no == no, JourneyRun.learner_id == learner.id)
    if lock:
        stmt = stmt.with_for_update()
    run = db.scalar(stmt)
    if run is None:
        raise HTTPException(404, "闯关记录不存在")
    return run


def view(run: JourneyRun) -> dict:
    snapshot = run.snapshot
    result = dict(run_no=run.run_no, scene_no=run.scene_no, title=snapshot["title"],
                  icon=snapshot["icon"], mode=run.mode, answered=len(run.answers),
                  total=len(tasks(snapshot, run.mode)), completed=run.completed_at is not None,
                  question=question(snapshot, run.mode, len(run.answers)),
                  completed_at=run.completed_at, correct=sum(a["correct"] for a in run.answers))
    # Preview disappears after the first answer; independent retrieval has no word bank.
    result["preview"] = [
        {key: item[key] for key in ("key", "english", "chinese", "example", "example_zh")}
        for item in snapshot["words"]
    ] if run.mode == "learn" and not run.answers else []
    result["corrections"] = [
        dict(phase_label={"match": "词义配对", "build": "组句练习", "recall": "独立回忆", "transfer": "情境运用"}[a["phase"]],
             answer=expected(a["phase"], snapshot["words"][a["index"] % len(snapshot["words"]) ]))
        for a in run.answers if not a["correct"]
    ] if run.completed_at else []
    if run.completed_at and run.mode == "learn":
        result.update(review_opens_at=run.completed_at + timedelta(hours=24),
                      review_closes_at=run.completed_at + timedelta(hours=48))
    return result


def create(db: Session, learner: Learner, snapshot: dict, parent: JourneyRun | None = None):
    run = JourneyRun(run_no=uuid4().hex, learner_id=learner.id, scene_no=snapshot["scene_no"],
                     mode="review" if parent else "learn", parent_id=parent.id if parent else None,
                     snapshot=deepcopy(snapshot), answers=[])
    db.add(run)
    db.flush()
    run.run_no = f"JRN-{run.created_at.year}-{run.id:04d}"
    db.commit()
    return view(run)


@router.get("/scenes")
def scenes(audience: Literal["children", "campus", "adult"] | None = None,
           level: Literal["starter", "stretch"] | None = None,
           learner: Learner = Depends(get_learner)):
    return [{k: v for k, v in scene.items() if k != "words"} | {"word_count": len(scene["words"])}
            for scene in SCENES if (not audience or audience == scene["audience"])
            and (not level or level == scene["level"])]


@router.post("/runs", status_code=201)
def start(body: StartInput, db: Session = Depends(get_db), learner: Learner = Depends(get_learner)):
    scene = next((s for s in SCENES if s["scene_no"] == body.scene_no), None)
    if scene is None:
        raise HTTPException(404, "场景不存在")
    return create(db, learner, scene)


@router.get("/runs/{run_no}")
def read(run_no: str, db: Session = Depends(get_db), learner: Learner = Depends(get_learner)):
    return view(owned(db, run_no, learner))


@router.post("/runs/{run_no}/answers")
def answer(run_no: str, body: AnswerInput, db: Session = Depends(get_db), learner: Learner = Depends(get_learner)):
    run = owned(db, run_no, learner, lock=True)
    if body.index < len(run.answers):
        previous = run.answers[body.index]
        if body.answer != previous["raw_answer"]:
            raise HTTPException(409, "这道题已经提交，不能修改首答")
        phase, item = tasks(run.snapshot, run.mode)[body.index]
        return dict(run=view(run), correct=previous["correct"], expected=expected(phase, item))
    if run.completed_at or body.index != len(run.answers):
        raise HTTPException(409, "题目进度已变化，请刷新后继续")
    at = utcnow()
    if run.mode == "review":
        parent = db.get(JourneyRun, run.parent_id)
        if parent is None or window(parent.completed_at, at) != "due":
            raise HTTPException(409, "正式复习仅可在学习完成后24–48小时内进行")
    phase, item = tasks(run.snapshot, run.mode)[body.index]
    correct = grade(phase, item, body.answer)
    run.answers = [*run.answers, dict(index=body.index, phase=phase, word_key=item["key"],
                                    raw_answer=body.answer, correct=correct, submitted_at=at.isoformat())]
    if len(run.answers) == len(tasks(run.snapshot, run.mode)):
        run.completed_at = at
    db.commit()
    return dict(run=view(run), correct=correct, expected=expected(phase, item))


@router.post("/runs/{run_no}/review")
def review(run_no: str, db: Session = Depends(get_db), learner: Learner = Depends(get_learner)):
    parent = owned(db, run_no, learner, lock=True)
    if parent.mode != "learn" or not parent.completed_at:
        raise HTTPException(409, "请先完成学习轮次")
    if window(parent.completed_at, utcnow()) != "due":
        raise HTTPException(409, "正式复习仅可在学习完成后24–48小时内进行")
    previous = db.scalar(select(JourneyRun).where(JourneyRun.parent_id == parent.id))
    return view(previous) if previous else create(db, learner, parent.snapshot, parent)


@router.get("/dashboard")
def dashboard(db: Session = Depends(get_db), learner: Learner = Depends(get_learner)):
    runs = db.scalars(select(JourneyRun).where(JourneyRun.learner_id == learner.id)
                      .order_by(JourneyRun.created_at.desc())).all()
    reviews = {r.parent_id: r for r in runs if r.mode == "review"}
    at = utcnow()
    eligible = recall_done = recall_correct = transfer_done = transfer_correct = 0
    items = []
    for run in runs:
        if run.mode != "learn":
            continue
        state = "learning"
        review_run = reviews.get(run.id)
        if run.completed_at:
            state = window(run.completed_at, at)
            if state != "waiting":
                eligible += len(run.snapshot["words"])
                if review_run:
                    for a in review_run.answers:
                        if a["phase"] == "recall":
                            recall_done += 1
                            recall_correct += int(a["correct"])
                        else:
                            transfer_done += 1
                            transfer_correct += int(a["correct"])
            if review_run and review_run.completed_at:
                state = "reviewed"
        items.append(dict(run_no=run.run_no, title=run.snapshot["title"], icon=run.snapshot["icon"],
                          state=state, state_label={"learning": "继续学习", "waiting": "明日再见", "due": "可以复习", "expired": "复习窗口已过", "reviewed": "已完成复习"}[state],
                          review_run_no=review_run.run_no if review_run else None,
                          opens_at=run.completed_at + timedelta(hours=24) if run.completed_at else None,
                          closes_at=run.completed_at + timedelta(hours=48) if run.completed_at else None))
    def metric(done, correct):
        return dict(answered=done, correct=correct, eligible=eligible,
                    accuracy=ratio(correct, done), participation=ratio(done, eligible),
                    overall=ratio(correct, eligible))
    return dict(recent=items[:30], recall=metric(recall_done, recall_correct),
                transfer=metric(transfer_done, transfer_correct),
                denominator_label="已到学习完成后24小时的学习机会（轮次×词条，包含过期未答）")
