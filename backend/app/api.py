from collections import defaultdict
from datetime import UTC, datetime
from decimal import Decimal
from typing import Annotated

from fastapi import APIRouter, Depends, Header, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.core import get_settings
from app.db import get_db
from app.models import (
    AssessmentBlueprint,
    ExerciseQuestion,
    ExternalExamResult,
    Learner,
    LearnerVocabulary,
    LearningPlan,
    MistakeRecord,
    PlanActivity,
    PracticeAttempt,
    Resource,
    SkillScore,
    TestAttempt,
    TestForm,
    TestFormQuestion,
    VocabularyEntry,
)
from app.schemas import (
    AttemptCreate,
    AttemptRead,
    ExternalResultCreate,
    ExternalResultRead,
    LearnerCreate,
    LearnerRead,
    PlanActivityCreate,
    PlanActivityRead,
    PlanActivityUpdate,
    PlanCreate,
    PlanRead,
    PlanUpdate,
    ResourceRead,
    TestAttemptCreate,
    TestAttemptRead,
    VocabularyCreate,
    VocabularyRead,
    VocabularyStatusUpdate,
)

router = APIRouter(prefix="/api/v1")
DbSession = Annotated[Session, Depends(get_db)]


def require_development_owner(
    learner_no: str,
    db: DbSession,
    x_el_dev_learner_no: Annotated[str | None, Header()] = None,
) -> Learner:
    settings = get_settings()
    if settings.environment != "development":
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail="认证服务尚未配置，个人数据接口暂不可用",
        )
    if not x_el_dev_learner_no:
        raise HTTPException(status_code=401, detail="开发环境请求需要 X-EL-Dev-Learner-No")
    if x_el_dev_learner_no != learner_no:
        raise HTTPException(status_code=403, detail="无权访问其他学习者的数据")
    learner = db.scalar(select(Learner).where(Learner.business_no == learner_no))
    if learner is None:
        raise HTTPException(status_code=404, detail="未找到学习者")
    return learner


def get_owned_plan(db: Session, learner: Learner, plan_no: str) -> LearningPlan:
    plan = db.scalar(
        select(LearningPlan).where(
            LearningPlan.business_no == plan_no,
            LearningPlan.learner_id == learner.id,
        )
    )
    if plan is None:
        raise HTTPException(status_code=404, detail="未找到学习计划")
    return plan


@router.get("/health")
def health() -> dict[str, str]:
    return {"status": "ok"}


@router.post("/learners", response_model=LearnerRead, status_code=201)
def create_learner(payload: LearnerCreate, db: DbSession) -> Learner:
    if get_settings().environment != "development":
        raise HTTPException(status_code=503, detail="学习者注册流程尚未配置")
    learner = Learner(display_name=payload.display_name.strip())
    db.add(learner)
    db.commit()
    db.refresh(learner)
    return learner


@router.post("/learners/{learner_no}/plans", response_model=PlanRead, status_code=201)
def create_plan(
    learner_no: str,
    payload: PlanCreate,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> LearningPlan:
    plan = LearningPlan(
        learner_id=learner.id,
        exam_track=payload.exam_track,
        start_level=payload.start_level.strip(),
        target_score=payload.target_score,
        score_scale=payload.score_scale,
        start_date=payload.start_date,
        end_date=payload.end_date,
        status="draft",
    )
    db.add(plan)
    db.commit()
    db.refresh(plan)
    return plan


@router.get("/learners/{learner_no}/plans", response_model=list[PlanRead])
def list_plans(
    learner_no: str,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> list[LearningPlan]:
    return list(
        db.scalars(
            select(LearningPlan)
            .where(LearningPlan.learner_id == learner.id)
            .order_by(LearningPlan.created_at.desc())
        ).all()
    )


@router.get("/learners/{learner_no}/plans/{plan_no}", response_model=PlanRead)
def read_plan(
    learner_no: str,
    plan_no: str,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> LearningPlan:
    return get_owned_plan(db, learner, plan_no)


@router.patch("/learners/{learner_no}/plans/{plan_no}", response_model=PlanRead)
def update_plan(
    learner_no: str,
    plan_no: str,
    payload: PlanUpdate,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> LearningPlan:
    plan = get_owned_plan(db, learner, plan_no)
    updates = payload.model_dump(exclude_unset=True)
    new_start = updates.get("start_date", plan.start_date)
    new_end = updates.get("end_date", plan.end_date)
    if new_end <= new_start:
        raise HTTPException(status_code=422, detail="结束日期必须晚于开始日期")
    if "target_score" in updates:
        score = updates["target_score"]
        maximum = Decimal(9) if plan.exam_track == "IELTS" else Decimal(710)
        if score is not None and score > maximum:
            raise HTTPException(status_code=422, detail="目标分数超出当前考试量尺")
        if (
            score is not None
            and plan.exam_track == "IELTS"
            and score * 2 != (score * 2).to_integral_value()
        ):
            raise HTTPException(status_code=422, detail="雅思目标分数按 0.5 分递增")
        if score is not None and plan.exam_track != "IELTS" and score != score.to_integral_value():
            raise HTTPException(status_code=422, detail="四六级目标分数必须为整数")
    if "status" in updates and updates["status"] is not None:
        allowed_transitions = {
            "draft": {"draft", "active", "cancelled"},
            "active": {"active", "paused", "completed", "cancelled"},
            "paused": {"paused", "active", "cancelled"},
            "completed": {"completed"},
            "cancelled": {"cancelled"},
        }
        if updates["status"] not in allowed_transitions[plan.status]:
            raise HTTPException(status_code=409, detail="当前学习计划状态不允许此迁移")
    for key, value in updates.items():
        setattr(plan, key, value)
    db.commit()
    db.refresh(plan)
    return plan


@router.get(
    "/learners/{learner_no}/plans/{plan_no}/activities",
    response_model=list[PlanActivityRead],
)
def list_plan_activities(
    learner_no: str,
    plan_no: str,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> list[PlanActivity]:
    plan = get_owned_plan(db, learner, plan_no)
    return list(
        db.scalars(
            select(PlanActivity)
            .where(PlanActivity.plan_id == plan.id)
            .order_by(PlanActivity.scheduled_date, PlanActivity.sort_order, PlanActivity.id)
        ).all()
    )


@router.post(
    "/learners/{learner_no}/plans/{plan_no}/activities",
    response_model=PlanActivityRead,
    status_code=201,
)
def add_plan_activity(
    learner_no: str,
    plan_no: str,
    payload: PlanActivityCreate,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> PlanActivity:
    plan = get_owned_plan(db, learner, plan_no)
    if payload.scheduled_date and not (plan.start_date <= payload.scheduled_date <= plan.end_date):
        raise HTTPException(status_code=422, detail="活动日期必须位于学习计划周期内")
    activity = PlanActivity(
        plan_id=plan.id,
        title=payload.title.strip(),
        skill_type=payload.skill_type,
        scheduled_date=payload.scheduled_date,
        sort_order=payload.sort_order,
    )
    db.add(activity)
    db.commit()
    db.refresh(activity)
    return activity


@router.patch(
    "/learners/{learner_no}/plans/{plan_no}/activities/{activity_no}",
    response_model=PlanActivityRead,
)
def update_plan_activity(
    learner_no: str,
    plan_no: str,
    activity_no: str,
    payload: PlanActivityUpdate,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> PlanActivity:
    plan = get_owned_plan(db, learner, plan_no)
    activity = db.scalar(
        select(PlanActivity).where(
            PlanActivity.business_no == activity_no,
            PlanActivity.plan_id == plan.id,
        )
    )
    if activity is None:
        raise HTTPException(status_code=404, detail="未找到计划活动")
    activity.status = payload.status
    db.commit()
    db.refresh(activity)
    return activity


@router.get("/resources", response_model=list[ResourceRead])
def search_resources(
    db: DbSession,
    exam_track: str | None = Query(default=None, pattern="^(CET4|CET6|IELTS)$"),
    skill_type: str | None = Query(
        default=None, pattern="^(listening|speaking|reading|writing|vocabulary)$"
    ),
    keyword: str | None = Query(default=None, min_length=1, max_length=100),
    limit: int = Query(default=50, ge=1, le=100),
) -> list[Resource]:
    query = select(Resource).where(Resource.status == "published")
    if exam_track:
        query = query.where(Resource.exam_track == exam_track)
    if skill_type:
        query = query.where(Resource.skill_type == skill_type)
    if keyword:
        query = query.where(Resource.title.ilike(f"%{keyword.strip()}%"))
    return list(db.scalars(query.order_by(Resource.title).limit(limit)).all())


@router.get("/resources/{resource_no}", response_model=ResourceRead)
def read_resource(resource_no: str, db: DbSession) -> Resource:
    resource = db.scalar(
        select(Resource).where(Resource.business_no == resource_no, Resource.status == "published")
    )
    if resource is None:
        raise HTTPException(status_code=404, detail="未找到可用学习资料")
    return resource


@router.get("/vocabulary/search", response_model=list[VocabularyRead])
def search_vocabulary(
    db: DbSession,
    q: str = Query(min_length=1, max_length=120),
    limit: int = Query(default=20, ge=1, le=100),
) -> list[VocabularyEntry]:
    return list(
        db.scalars(
            select(VocabularyEntry)
            .where(VocabularyEntry.lemma.ilike(f"%{q.strip()}%"))
            .order_by(VocabularyEntry.lemma)
            .limit(limit)
        ).all()
    )


@router.post("/learners/{learner_no}/vocabulary", response_model=VocabularyRead, status_code=201)
def add_vocabulary(
    learner_no: str,
    payload: VocabularyCreate,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> VocabularyEntry:
    entry = db.scalar(
        select(VocabularyEntry).where(VocabularyEntry.lemma == payload.lemma.strip().lower())
    )
    if entry is None:
        entry = VocabularyEntry(
            lemma=payload.lemma.strip().lower(),
            part_of_speech=payload.part_of_speech,
            definition_zh=payload.definition_zh,
            example=payload.example,
            source=payload.source,
        )
        db.add(entry)
        db.flush()
    saved = db.get(LearnerVocabulary, (learner.id, entry.id))
    if saved is None:
        db.add(LearnerVocabulary(learner_id=learner.id, vocabulary_id=entry.id))
    db.commit()
    db.refresh(entry)
    return entry


@router.get("/learners/{learner_no}/vocabulary", response_model=list[VocabularyRead])
def list_vocabulary(
    learner_no: str,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
    status_filter: str | None = Query(
        default=None, alias="status", pattern="^(new|reviewing|mastered)$"
    ),
) -> list[VocabularyEntry]:
    query = (
        select(VocabularyEntry)
        .join(LearnerVocabulary)
        .where(LearnerVocabulary.learner_id == learner.id)
    )
    if status_filter:
        query = query.where(LearnerVocabulary.status == status_filter)
    return list(db.scalars(query.order_by(VocabularyEntry.lemma)).all())


@router.patch("/learners/{learner_no}/vocabulary/{vocabulary_no}")
def update_vocabulary_status(
    learner_no: str,
    vocabulary_no: str,
    payload: VocabularyStatusUpdate,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> dict[str, str]:
    saved = db.scalar(
        select(LearnerVocabulary)
        .join(VocabularyEntry)
        .where(
            LearnerVocabulary.learner_id == learner.id,
            VocabularyEntry.business_no == vocabulary_no,
        )
    )
    if saved is None:
        raise HTTPException(status_code=404, detail="未找到已收藏词汇")
    saved.status = payload.status
    saved.saved_at = datetime.now(UTC)
    db.commit()
    return {"status": payload.status}


@router.get("/questions")
def list_questions(
    db: DbSession,
    exam_track: str = Query(pattern="^(CET4|CET6|IELTS)$"),
    skill_type: str = Query(pattern="^(listening|speaking|reading|writing|vocabulary)$"),
    limit: int = Query(default=20, ge=1, le=100),
) -> list[dict[str, object]]:
    questions = db.scalars(
        select(ExerciseQuestion)
        .where(
            ExerciseQuestion.exam_track == exam_track,
            ExerciseQuestion.skill_type == skill_type,
            ExerciseQuestion.status == "published",
        )
        .limit(limit)
    ).all()
    return [
        {
            "business_no": question.business_no,
            "exam_track": question.exam_track,
            "skill_type": question.skill_type,
            "difficulty": question.difficulty,
            "content": question.content,
            "score_value": question.score_value,
        }
        for question in questions
    ]


@router.post(
    "/learners/{learner_no}/questions/{question_no}/attempts",
    response_model=AttemptRead,
    status_code=201,
)
def submit_practice_attempt(
    learner_no: str,
    question_no: str,
    payload: AttemptCreate,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> PracticeAttempt:
    question = db.scalar(
        select(ExerciseQuestion).where(ExerciseQuestion.business_no == question_no)
    )
    if question is None or question.status != "published":
        raise HTTPException(status_code=404, detail="未找到可练习题目")
    is_correct = None
    score = None
    if question.is_objective and question.answer_key is not None:
        is_correct = payload.answer == question.answer_key
        score = question.score_value if is_correct else Decimal(0)
    attempt = PracticeAttempt(
        learner_id=learner.id,
        question_id=question.id,
        answer=payload.answer,
        is_correct=is_correct,
        score=score,
    )
    db.add(attempt)
    if is_correct is False:
        mistake = db.scalar(
            select(MistakeRecord).where(
                MistakeRecord.learner_id == learner.id,
                MistakeRecord.question_id == question.id,
            )
        )
        if mistake is None:
            db.add(MistakeRecord(learner_id=learner.id, question_id=question.id))
        else:
            mistake.status = "reviewing"
    db.commit()
    db.refresh(attempt)
    return attempt


@router.get("/learners/{learner_no}/mistakes")
def list_mistakes(
    learner_no: str,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
    status_filter: str | None = Query(
        default=None, alias="status", pattern="^(new|reviewing|cleared)$"
    ),
) -> list[dict[str, object]]:
    query = (
        select(MistakeRecord, ExerciseQuestion)
        .join(ExerciseQuestion, MistakeRecord.question_id == ExerciseQuestion.id)
        .where(MistakeRecord.learner_id == learner.id)
    )
    if status_filter:
        query = query.where(MistakeRecord.status == status_filter)
    return [
        {
            "mistake_no": mistake.business_no,
            "status": mistake.status,
            "question_no": question.business_no,
            "exam_track": question.exam_track,
            "skill_type": question.skill_type,
            "difficulty": question.difficulty,
        }
        for mistake, question in db.execute(query.order_by(MistakeRecord.created_at.desc())).all()
    ]


@router.patch("/learners/{learner_no}/mistakes/{mistake_no}")
def update_mistake(
    learner_no: str,
    mistake_no: str,
    status_value: str,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> dict[str, str]:
    if status_value not in {"new", "reviewing", "cleared"}:
        raise HTTPException(status_code=422, detail="错题状态无效")
    mistake = db.scalar(
        select(MistakeRecord).where(
            MistakeRecord.business_no == mistake_no,
            MistakeRecord.learner_id == learner.id,
        )
    )
    if mistake is None:
        raise HTTPException(status_code=404, detail="未找到错题记录")
    mistake.status = status_value
    mistake.last_reviewed_at = datetime.now(UTC)
    db.commit()
    return {"status": mistake.status}


@router.get("/assessment-forms")
def list_assessment_forms(
    db: DbSession,
    exam_track: str = Query(pattern="^(CET4|CET6|IELTS)$"),
    skill_type: str | None = Query(
        default=None, pattern="^(listening|speaking|reading|writing|vocabulary)$"
    ),
) -> list[dict[str, object]]:
    query = (
        select(TestForm, AssessmentBlueprint)
        .join(AssessmentBlueprint, TestForm.blueprint_id == AssessmentBlueprint.id)
        .where(
            AssessmentBlueprint.exam_track == exam_track,
            AssessmentBlueprint.status == "approved",
            TestForm.status == "approved",
        )
    )
    if skill_type:
        query = query.where(AssessmentBlueprint.skill_type == skill_type)
    return [
        {
            "form_no": form.business_no,
            "variant": form.variant,
            "exam_track": blueprint.exam_track,
            "skill_type": blueprint.skill_type,
            "question_count": blueprint.question_count,
            "total_points": blueprint.total_points,
            "duration_minutes": blueprint.duration_minutes,
            "rubric_version": blueprint.rubric_version,
        }
        for form, blueprint in db.execute(
            query.order_by(AssessmentBlueprint.skill_type, TestForm.variant)
        ).all()
    ]


@router.get("/assessment-forms/{form_no}")
def read_assessment_form(form_no: str, db: DbSession) -> dict[str, object]:
    form = db.scalar(
        select(TestForm).where(TestForm.business_no == form_no, TestForm.status == "approved")
    )
    if form is None:
        raise HTTPException(status_code=404, detail="未找到可用测评试卷")
    blueprint = db.get(AssessmentBlueprint, form.blueprint_id)
    if blueprint is None or blueprint.status != "approved":
        raise HTTPException(status_code=404, detail="未找到可用测评蓝图")
    form_questions = db.execute(
        select(TestFormQuestion, ExerciseQuestion)
        .join(ExerciseQuestion, TestFormQuestion.question_id == ExerciseQuestion.id)
        .where(TestFormQuestion.form_id == form.id)
        .order_by(TestFormQuestion.position)
    ).all()
    return {
        "form_no": form.business_no,
        "variant": form.variant,
        "exam_track": blueprint.exam_track,
        "skill_type": blueprint.skill_type,
        "question_count": blueprint.question_count,
        "total_points": blueprint.total_points,
        "duration_minutes": blueprint.duration_minutes,
        "rubric_version": blueprint.rubric_version,
        "questions": [
            {
                "question_no": question.business_no,
                "position": form_question.position,
                "points": form_question.points,
                "difficulty": question.difficulty,
                "content": question.content,
                "is_objective": question.is_objective,
            }
            for form_question, question in form_questions
        ],
    }


@router.post(
    "/learners/{learner_no}/assessment-attempts", response_model=TestAttemptRead, status_code=201
)
def create_test_attempt(
    learner_no: str,
    payload: TestAttemptCreate,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> dict[str, object]:
    plan = get_owned_plan(db, learner, payload.plan_no)
    form = db.scalar(
        select(TestForm).where(
            TestForm.business_no == payload.form_no, TestForm.status == "approved"
        )
    )
    if form is None:
        raise HTTPException(status_code=404, detail="未找到可用测评试卷")
    blueprint = db.get(AssessmentBlueprint, form.blueprint_id)
    if (
        blueprint is None
        or blueprint.exam_track != plan.exam_track
        or blueprint.status != "approved"
    ):
        raise HTTPException(status_code=422, detail="测评方向与学习计划不匹配")
    expected_variant = "A" if payload.phase == "pre" else "B"
    if form.variant != expected_variant:
        raise HTTPException(status_code=422, detail="前测必须使用 A 卷，后测必须使用 B 卷")
    existing = db.scalar(
        select(TestAttempt).where(
            TestAttempt.plan_id == plan.id,
            TestAttempt.learner_id == learner.id,
            TestAttempt.form_id == form.id,
            TestAttempt.phase == payload.phase,
        )
    )
    if existing is not None:
        raise HTTPException(status_code=409, detail="该计划周期的此阶段测评已提交")

    submitted_answers = {item.question_no: item.answer for item in payload.answers}
    form_questions = db.execute(
        select(TestFormQuestion, ExerciseQuestion)
        .join(ExerciseQuestion, TestFormQuestion.question_id == ExerciseQuestion.id)
        .where(TestFormQuestion.form_id == form.id)
        .order_by(TestFormQuestion.position)
    ).all()
    question_by_no = {
        question.business_no: (form_question, question)
        for form_question, question in form_questions
    }
    if set(submitted_answers) - set(question_by_no):
        raise HTTPException(status_code=422, detail="答案中包含不属于该试卷的题目")

    score = Decimal(0)
    max_score = Decimal(0)
    has_subjective = False
    for form_question, question in question_by_no.values():
        max_score += form_question.points
        answer = submitted_answers.get(question.business_no)
        if question.is_objective and question.answer_key is not None and answer is not None:
            if answer == question.answer_key:
                score += form_question.points
        else:
            has_subjective = True

    attempt = TestAttempt(
        learner_id=learner.id,
        plan_id=plan.id,
        form_id=form.id,
        phase=payload.phase,
        status="awaiting_review" if has_subjective else "graded",
        answers=submitted_answers,
        total_score=score if not has_subjective else None,
        score_scale="EL_TEST_POINTS",
        rubric_version=blueprint.rubric_version,
        submitted_at=datetime.now(UTC),
    )
    db.add(attempt)
    db.flush()
    db.add(
        SkillScore(
            attempt_id=attempt.id,
            skill_type=blueprint.skill_type,
            score=score,
            max_score=max_score,
            score_scale="EL_TEST_POINTS",
        )
    )
    db.commit()
    db.refresh(attempt)
    skill_scores = db.scalars(select(SkillScore).where(SkillScore.attempt_id == attempt.id)).all()
    return {
        "business_no": attempt.business_no,
        "phase": attempt.phase,
        "status": attempt.status,
        "total_score": attempt.total_score,
        "score_scale": attempt.score_scale,
        "submitted_at": attempt.submitted_at,
        "skill_scores": [
            {"skill_type": item.skill_type, "score": item.score, "max_score": item.max_score}
            for item in skill_scores
        ],
    }


@router.get("/learners/{learner_no}/progress")
def learning_progress(
    learner_no: str,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> dict[str, object]:
    plans = db.scalars(select(LearningPlan).where(LearningPlan.learner_id == learner.id)).all()
    reports: list[dict[str, object]] = []
    for plan in plans:
        attempts = db.scalars(
            select(TestAttempt)
            .where(TestAttempt.learner_id == learner.id, TestAttempt.plan_id == plan.id)
            .order_by(TestAttempt.submitted_at)
        ).all()
        phase_scores: dict[str, dict[str, dict[str, Decimal]]] = {"pre": {}, "post": {}}
        for attempt in attempts:
            if attempt.status != "graded":
                continue
            form = db.get(TestForm, attempt.form_id)
            blueprint = db.get(AssessmentBlueprint, form.blueprint_id) if form else None
            if blueprint is None:
                continue
            scores = db.scalars(select(SkillScore).where(SkillScore.attempt_id == attempt.id)).all()
            aggregate = phase_scores[attempt.phase].setdefault(
                blueprint.skill_type, {"score": Decimal(0), "max_score": Decimal(0)}
            )
            for item in scores:
                aggregate["score"] += item.score
                aggregate["max_score"] += item.max_score

        def total_for(
            phase: str, scores_by_phase: dict[str, dict[str, dict[str, Decimal]]] = phase_scores
        ) -> Decimal | None:
            skills = scores_by_phase[phase]
            if set(skills) != {"listening", "speaking", "reading", "writing", "vocabulary"}:
                return None
            return sum((value["score"] for value in skills.values()), Decimal(0))

        pre_score = total_for("pre")
        post_score = total_for("post")
        score_change = (
            post_score - pre_score if pre_score is not None and post_score is not None else None
        )
        skill_changes: dict[str, Decimal] = {}
        if pre_score is not None and post_score is not None:
            for skill in phase_scores["pre"]:
                skill_changes[skill] = (
                    phase_scores["post"][skill]["score"] - phase_scores["pre"][skill]["score"]
                )
        reports.append(
            {
                "plan_no": plan.business_no,
                "exam_track": plan.exam_track,
                "target_score_scale": plan.score_scale,
                "test_score_scale": "EL_TEST_POINTS",
                "pre_score": pre_score,
                "post_score": post_score,
                "score_change": score_change,
                "skill_changes": skill_changes,
            }
        )
    return {"plans": reports}


@router.get("/analytics/assessment-summary")
def assessment_summary(db: DbSession) -> dict[str, object]:
    if get_settings().environment != "development":
        raise HTTPException(status_code=503, detail="汇总分析接口尚未开放")

    required_skills = {"listening", "speaking", "reading", "writing", "vocabulary"}
    phase_data: dict[tuple[int, str], dict[str, object]] = {}
    rows = db.execute(
        select(TestAttempt, LearningPlan, AssessmentBlueprint, SkillScore)
        .join(LearningPlan, TestAttempt.plan_id == LearningPlan.id)
        .join(TestForm, TestAttempt.form_id == TestForm.id)
        .join(AssessmentBlueprint, TestForm.blueprint_id == AssessmentBlueprint.id)
        .join(SkillScore, SkillScore.attempt_id == TestAttempt.id)
        .where(TestAttempt.status == "graded")
    ).all()
    for attempt, plan, blueprint, skill_score in rows:
        key = (plan.id, attempt.phase)
        phase = phase_data.setdefault(
            key,
            {
                "learner_id": plan.learner_id,
                "exam_track": plan.exam_track,
                "skills": defaultdict(lambda: {"score": Decimal(0), "max_score": Decimal(0)}),
            },
        )
        if attempt.score_scale != "EL_TEST_POINTS":
            continue
        skill = phase["skills"][blueprint.skill_type]
        skill["score"] += skill_score.score
        skill["max_score"] += skill_score.max_score

    deltas_by_exam: dict[str, list[dict[str, object]]] = defaultdict(list)
    plans = db.scalars(select(LearningPlan)).all()
    for plan in plans:
        pre = phase_data.get((plan.id, "pre"))
        post = phase_data.get((plan.id, "post"))
        if pre is None or post is None:
            continue
        pre_skills = pre["skills"]
        post_skills = post["skills"]
        if set(pre_skills) != required_skills or set(post_skills) != required_skills:
            continue
        skill_deltas = {
            skill: post_skills[skill]["score"] - pre_skills[skill]["score"]
            for skill in required_skills
        }
        total_delta = sum(skill_deltas.values(), Decimal(0))
        deltas_by_exam[plan.exam_track].append(
            {"total_delta": total_delta, "skill_deltas": skill_deltas}
        )

    summaries = []
    for exam_track, cycles in sorted(deltas_by_exam.items()):
        denominator = len(cycles)
        improved = sum(1 for cycle in cycles if cycle["total_delta"] > 0)
        average_total = sum((cycle["total_delta"] for cycle in cycles), Decimal(0)) / denominator
        average_skills = {
            skill: sum((cycle["skill_deltas"][skill] for cycle in cycles), Decimal(0)) / denominator
            for skill in sorted(required_skills)
        }
        summaries.append(
            {
                "exam_track": exam_track,
                "completed_cycles": denominator,
                "improved_cycles": improved,
                "improvement_rate_percent": (Decimal(improved) * 100 / denominator).quantize(
                    Decimal("0.01")
                ),
                "average_total_score_change": average_total,
                "average_skill_score_change": average_skills,
                "score_scale": "EL_TEST_POINTS",
            }
        )
    return {"groups": summaries}


@router.post(
    "/learners/{learner_no}/exam-results", response_model=ExternalResultRead, status_code=201
)
def add_external_result(
    learner_no: str,
    payload: ExternalResultCreate,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> ExternalExamResult:
    result = ExternalExamResult(
        learner_id=learner.id,
        exam_track=payload.exam_track,
        exam_date=payload.exam_date,
        total_score=payload.total_score,
        score_scale="IELTS_BAND" if payload.exam_track == "IELTS" else "CET_710",
        evidence_ref=payload.evidence_ref,
    )
    db.add(result)
    db.commit()
    db.refresh(result)
    return result


@router.get("/learners/{learner_no}/exam-results", response_model=list[ExternalResultRead])
def list_external_results(
    learner_no: str,
    db: DbSession,
    learner: Annotated[Learner, Depends(require_development_owner)],
) -> list[ExternalExamResult]:
    return list(
        db.scalars(
            select(ExternalExamResult)
            .where(ExternalExamResult.learner_id == learner.id)
            .order_by(ExternalExamResult.exam_date.desc())
        ).all()
    )
