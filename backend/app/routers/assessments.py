from datetime import datetime, timezone
from decimal import Decimal

from fastapi import APIRouter, Depends, HTTPException, Path, Query
from sqlalchemy import select
from sqlalchemy.orm import Session

from ..constants import EXAM_TRACKS, SCALE_BY_TRACK, TEST_PHASES
from ..db import get_db
from ..models import (
    AssessmentBlueprint,
    Learner,
    SkillScore,
    TestAttempt,
    TestForm,
)
from ..schemas import (
    AssessmentFormOut,
    AssessmentSubmitIn,
    AttemptResultOut,
    BlueprintOut,
)
from ..serializers import (
    attempt_result,
    attempt_summary,
    blueprint_payload,
    form_question_rows,
    question_payload,
)
from ..services.numbering import next_business_no
from ..services.scoring import skill_summary
from .common import get_learner

router = APIRouter(prefix="/api", tags=["测评"])


def _get_blueprint(db: Session, blueprint_no: str) -> AssessmentBlueprint:
    blueprint = db.execute(
        select(AssessmentBlueprint).where(
            AssessmentBlueprint.blueprint_no == blueprint_no
        )
    ).scalar_one_or_none()
    if blueprint is None:
        raise HTTPException(status_code=404, detail="测评蓝图不存在")
    return blueprint


def _get_form(db: Session, blueprint: AssessmentBlueprint, phase: str) -> TestForm:
    variant = "A" if phase == "pre" else "B"
    form = db.execute(
        select(TestForm).where(
            TestForm.blueprint_id == blueprint.id, TestForm.variant == variant
        )
    ).scalar_one_or_none()
    if form is None:
        raise HTTPException(status_code=404, detail="该测评暂未提供对应试卷")
    return form


def _latest_attempt(
    db: Session, learner: Learner, blueprint: AssessmentBlueprint, phase: str
) -> TestAttempt | None:
    return db.execute(
        select(TestAttempt)
        .where(
            TestAttempt.learner_id == learner.id,
            TestAttempt.phase == phase,
            TestAttempt.status == "graded",
            TestAttempt.form_id.in_(
                select(TestForm.id).where(TestForm.blueprint_id == blueprint.id)
            ),
        )
        .order_by(TestAttempt.submitted_at.desc(), TestAttempt.id.desc())
    ).scalars().first()


@router.get(
    "/assessment-blueprints",
    response_model=list[BlueprintOut],
    summary="测评蓝图列表（按考试方向）",
)
def list_blueprints(
    exam_track: str | None = Query(default=None), db: Session = Depends(get_db)
) -> list[dict]:
    if exam_track and exam_track not in EXAM_TRACKS:
        raise HTTPException(status_code=400, detail="考试方向无效")
    stmt = select(AssessmentBlueprint)
    if exam_track:
        stmt = stmt.where(AssessmentBlueprint.exam_track == exam_track)
    blueprints = list(
        db.execute(stmt.order_by(AssessmentBlueprint.blueprint_no)).scalars()
    )
    return [blueprint_payload(item) for item in blueprints]


@router.get(
    "/assessment-blueprints/{blueprint_no}",
    response_model=BlueprintOut,
    summary="测评蓝图详情",
)
def read_blueprint(blueprint_no: str, db: Session = Depends(get_db)) -> dict:
    return blueprint_payload(_get_blueprint(db, blueprint_no))


@router.get(
    "/assessments/attempts/{attempt_no}",
    response_model=AttemptResultOut,
    summary="测评结果与逐题回显",
)
def read_attempt(
    attempt_no: str,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    attempt = db.execute(
        select(TestAttempt).where(
            TestAttempt.test_attempt_no == attempt_no,
            TestAttempt.learner_id == learner.id,
        )
    ).scalar_one_or_none()
    if attempt is None:
        raise HTTPException(status_code=404, detail="测评记录不存在")
    return attempt_result(db, attempt)


@router.get(
    "/assessments/{blueprint_no}/{phase}",
    response_model=AssessmentFormOut,
    summary="加载前测/后测试卷（A 卷前测、B 卷后测）",
)
def read_assessment(
    blueprint_no: str,
    phase: str = Path(...),
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    if phase not in TEST_PHASES:
        raise HTTPException(status_code=400, detail="测评阶段无效")
    blueprint = _get_blueprint(db, blueprint_no)
    form = _get_form(db, blueprint, phase)
    rows = form_question_rows(db, form.id)
    questions = []
    for row in rows:
        payload = question_payload(row.question)
        payload["position"] = row.position
        payload["points"] = float(row.points)
        questions.append(payload)
    latest = _latest_attempt(db, learner, blueprint, phase)
    notice = (
        "前测使用 A 卷、后测使用 B 卷，题目不同但按同一蓝图配平；"
        "口语与写作尚未接入评分，相关分项显示为“待评分”，不提供自动得分。"
    )
    return {
        "blueprint": blueprint_payload(blueprint),
        "form_no": form.form_no,
        "variant": form.variant,
        "phase": phase,
        "duration_minutes": blueprint.duration_minutes,
        "questions": questions,
        "latest_attempt": attempt_summary(db, latest) if latest else None,
        "notice": notice,
    }


@router.post(
    "/assessments/{blueprint_no}/{phase}/attempts",
    response_model=AttemptResultOut,
    summary="提交前测/后测并计算分项成绩",
)
def submit_assessment(
    blueprint_no: str,
    phase: str,
    payload: AssessmentSubmitIn,
    db: Session = Depends(get_db),
    learner: Learner = Depends(get_learner),
) -> dict:
    if phase not in TEST_PHASES:
        raise HTTPException(status_code=400, detail="测评阶段无效")
    blueprint = _get_blueprint(db, blueprint_no)
    form = _get_form(db, blueprint, phase)
    rows = form_question_rows(db, form.id)
    question_nos = {row.question.question_no for row in rows}
    answers: dict[str, str] = {}
    for item in payload.answers:
        if item.question_no not in question_nos:
            raise HTTPException(status_code=400, detail="答案中包含不属于本试卷的题目")
        answers[item.question_no] = item.answer

    summary = skill_summary(rows, answers)
    attempt = TestAttempt(
        test_attempt_no=next_business_no(db, "TAT"),
        learner_id=learner.id,
        form_id=form.id,
        phase=phase,
        status="graded",
        total_score=summary["total_score"],
        scale_id=SCALE_BY_TRACK[blueprint.exam_track],
        rubric_version=blueprint.rubric_version,
        answers=answers,
        submitted_at=datetime.now(timezone.utc),
    )
    db.add(attempt)
    db.flush()
    for skill, values in summary["skills"].items():
        db.add(
            SkillScore(
                attempt_id=attempt.id,
                skill_type=skill,
                score=values["score"],
                max_score=values["max_score"],
                scale_id=SCALE_BY_TRACK[blueprint.exam_track],
            )
        )
    db.commit()
    db.refresh(attempt)
    return attempt_result(db, attempt)
