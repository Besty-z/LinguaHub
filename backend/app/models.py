from datetime import UTC, date, datetime
from decimal import Decimal
from typing import Any
from zoneinfo import ZoneInfo

from sqlalchemy import (
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
    event,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.engine import Connection
from sqlalchemy.orm import Mapped, Mapper, mapped_column, relationship

from app.db import Base


def utc_now() -> datetime:
    return datetime.now(UTC)


class BusinessEntity(Base):
    __abstract__ = True
    __business_prefix__: str

    id: Mapped[int] = mapped_column(primary_key=True)
    business_no: Mapped[str | None] = mapped_column(
        String(32), unique=True, index=True, nullable=True
    )
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=utc_now, onupdate=utc_now
    )


class Learner(BusinessEntity):
    __tablename__ = "learners"
    __business_prefix__ = "LRN"

    display_name: Mapped[str] = mapped_column(String(80))

    plans: Mapped[list["LearningPlan"]] = relationship(back_populates="learner")
    saved_vocabulary: Mapped[list["LearnerVocabulary"]] = relationship(back_populates="learner")


class LearningPlan(BusinessEntity):
    __tablename__ = "learning_plans"
    __business_prefix__ = "PLN"

    learner_id: Mapped[int] = mapped_column(
        ForeignKey("learners.id", ondelete="CASCADE"), index=True
    )
    exam_track: Mapped[str] = mapped_column(String(16), index=True)
    start_level: Mapped[str] = mapped_column(String(80))
    target_score: Mapped[Decimal] = mapped_column(Numeric(6, 2))
    score_scale: Mapped[str] = mapped_column(String(24))
    start_date: Mapped[date] = mapped_column(Date)
    end_date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(20), default="draft")

    learner: Mapped[Learner] = relationship(back_populates="plans")
    activities: Mapped[list["PlanActivity"]] = relationship(
        back_populates="plan", cascade="all, delete-orphan"
    )


class PlanActivity(BusinessEntity):
    __tablename__ = "plan_activities"
    __business_prefix__ = "ACT"

    plan_id: Mapped[int] = mapped_column(
        ForeignKey("learning_plans.id", ondelete="CASCADE"), index=True
    )
    title: Mapped[str] = mapped_column(String(160))
    skill_type: Mapped[str] = mapped_column(String(24))
    scheduled_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="pending")
    sort_order: Mapped[int] = mapped_column(Integer, default=0)

    plan: Mapped[LearningPlan] = relationship(back_populates="activities")


class Resource(BusinessEntity):
    __tablename__ = "resources"
    __business_prefix__ = "RES"

    title: Mapped[str] = mapped_column(String(240), index=True)
    source_name: Mapped[str] = mapped_column(String(160))
    source_url: Mapped[str | None] = mapped_column(Text, nullable=True)
    exam_track: Mapped[str] = mapped_column(String(16), index=True)
    skill_type: Mapped[str] = mapped_column(String(24), index=True)
    level_range: Mapped[str | None] = mapped_column(String(80), nullable=True)
    format: Mapped[str] = mapped_column(String(40))
    access_method: Mapped[str] = mapped_column(String(16), default="link")
    permission_status: Mapped[str] = mapped_column(String(20), default="unverified")
    permission_note: Mapped[str | None] = mapped_column(Text, nullable=True)
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)


class VocabularyEntry(BusinessEntity):
    __tablename__ = "vocabulary_entries"
    __business_prefix__ = "VOC"

    lemma: Mapped[str] = mapped_column(String(120), index=True)
    part_of_speech: Mapped[str | None] = mapped_column(String(80), nullable=True)
    definition_zh: Mapped[str] = mapped_column(Text)
    example: Mapped[str | None] = mapped_column(Text, nullable=True)
    source: Mapped[str] = mapped_column(String(160))

    saved_by: Mapped[list["LearnerVocabulary"]] = relationship(back_populates="vocabulary")


class LearnerVocabulary(Base):
    __tablename__ = "learner_vocabulary"
    __table_args__ = (
        UniqueConstraint("learner_id", "vocabulary_id", name="uq_learner_vocabulary"),
    )

    learner_id: Mapped[int] = mapped_column(
        ForeignKey("learners.id", ondelete="CASCADE"), primary_key=True
    )
    vocabulary_id: Mapped[int] = mapped_column(
        ForeignKey("vocabulary_entries.id", ondelete="CASCADE"), primary_key=True
    )
    status: Mapped[str] = mapped_column(String(20), default="new")
    next_review_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)
    saved_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)

    learner: Mapped[Learner] = relationship(back_populates="saved_vocabulary")
    vocabulary: Mapped[VocabularyEntry] = relationship(back_populates="saved_by")


class ExerciseQuestion(BusinessEntity):
    __tablename__ = "exercise_questions"
    __business_prefix__ = "QST"

    exam_track: Mapped[str] = mapped_column(String(16), index=True)
    skill_type: Mapped[str] = mapped_column(String(24), index=True)
    difficulty: Mapped[str] = mapped_column(String(16))
    knowledge_tags: Mapped[list[str]] = mapped_column(JSONB, default=list)
    content: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    answer_key: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    score_value: Mapped[Decimal] = mapped_column(Numeric(6, 2), default=1)
    is_objective: Mapped[bool] = mapped_column(Boolean, default=True)
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)
    source_resource_id: Mapped[int | None] = mapped_column(
        ForeignKey("resources.id"), nullable=True
    )


class PracticeAttempt(BusinessEntity):
    __tablename__ = "practice_attempts"
    __business_prefix__ = "PRA"

    learner_id: Mapped[int] = mapped_column(
        ForeignKey("learners.id", ondelete="CASCADE"), index=True
    )
    question_id: Mapped[int] = mapped_column(ForeignKey("exercise_questions.id"), index=True)
    answer: Mapped[dict[str, Any] | None] = mapped_column(JSONB, nullable=True)
    is_correct: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    score: Mapped[Decimal | None] = mapped_column(Numeric(6, 2), nullable=True)
    attempted_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)


class MistakeRecord(BusinessEntity):
    __tablename__ = "mistake_records"
    __business_prefix__ = "MIS"
    __table_args__ = (
        UniqueConstraint("learner_id", "question_id", name="uq_learner_mistake_question"),
    )

    learner_id: Mapped[int] = mapped_column(
        ForeignKey("learners.id", ondelete="CASCADE"), index=True
    )
    question_id: Mapped[int] = mapped_column(ForeignKey("exercise_questions.id"), index=True)
    status: Mapped[str] = mapped_column(String(20), default="new")
    last_reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class AssessmentBlueprint(BusinessEntity):
    __tablename__ = "assessment_blueprints"
    __business_prefix__ = "ABP"
    __table_args__ = (
        UniqueConstraint(
            "exam_track", "skill_type", "version", name="uq_blueprint_track_skill_version"
        ),
    )

    exam_track: Mapped[str] = mapped_column(String(16), index=True)
    skill_type: Mapped[str] = mapped_column(String(24), index=True)
    version: Mapped[str] = mapped_column(String(32))
    question_count: Mapped[int] = mapped_column(Integer)
    total_points: Mapped[Decimal] = mapped_column(Numeric(7, 2))
    duration_minutes: Mapped[int] = mapped_column(Integer)
    rubric_version: Mapped[str] = mapped_column(String(32))
    difficulty_profile: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)


class TestForm(BusinessEntity):
    __tablename__ = "test_forms"
    __business_prefix__ = "TST"
    __table_args__ = (
        UniqueConstraint("blueprint_id", "variant", name="uq_test_form_blueprint_variant"),
    )

    blueprint_id: Mapped[int] = mapped_column(
        ForeignKey("assessment_blueprints.id", ondelete="CASCADE"), index=True
    )
    variant: Mapped[str] = mapped_column(String(1))
    status: Mapped[str] = mapped_column(String(20), default="draft", index=True)
    questions: Mapped[list["TestFormQuestion"]] = relationship(
        back_populates="form", cascade="all, delete-orphan", order_by="TestFormQuestion.position"
    )


class TestFormQuestion(Base):
    __tablename__ = "test_form_questions"
    __table_args__ = (
        UniqueConstraint("form_id", "position", name="uq_test_form_question_position"),
        UniqueConstraint("form_id", "question_id", name="uq_test_form_question_pair"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    form_id: Mapped[int] = mapped_column(
        ForeignKey("test_forms.id", ondelete="CASCADE"), index=True
    )
    question_id: Mapped[int] = mapped_column(ForeignKey("exercise_questions.id"), index=True)
    position: Mapped[int] = mapped_column(Integer)
    points: Mapped[Decimal] = mapped_column(Numeric(6, 2))

    form: Mapped[TestForm] = relationship(back_populates="questions")
    question: Mapped[ExerciseQuestion] = relationship()


class TestAttempt(BusinessEntity):
    __tablename__ = "test_attempts"
    __business_prefix__ = "TAT"
    __table_args__ = (
        UniqueConstraint(
            "learner_id",
            "plan_id",
            "form_id",
            "phase",
            name="uq_test_attempt_learner_plan_form_phase",
        ),
    )

    learner_id: Mapped[int] = mapped_column(
        ForeignKey("learners.id", ondelete="CASCADE"), index=True
    )
    plan_id: Mapped[int] = mapped_column(
        ForeignKey("learning_plans.id", ondelete="CASCADE"), index=True
    )
    form_id: Mapped[int] = mapped_column(ForeignKey("test_forms.id"), index=True)
    phase: Mapped[str] = mapped_column(String(8))
    status: Mapped[str] = mapped_column(String(20), default="in_progress")
    answers: Mapped[dict[str, Any]] = mapped_column(JSONB, default=dict)
    total_score: Mapped[Decimal | None] = mapped_column(Numeric(8, 2), nullable=True)
    score_scale: Mapped[str] = mapped_column(String(24))
    rubric_version: Mapped[str | None] = mapped_column(String(32), nullable=True)
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utc_now)
    submitted_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class SkillScore(Base):
    __tablename__ = "skill_scores"
    __table_args__ = (
        UniqueConstraint("attempt_id", "skill_type", name="uq_skill_score_attempt_skill"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    attempt_id: Mapped[int] = mapped_column(
        ForeignKey("test_attempts.id", ondelete="CASCADE"), index=True
    )
    skill_type: Mapped[str] = mapped_column(String(24))
    score: Mapped[Decimal] = mapped_column(Numeric(8, 2))
    max_score: Mapped[Decimal] = mapped_column(Numeric(8, 2))
    score_scale: Mapped[str] = mapped_column(String(24))


class ExternalExamResult(BusinessEntity):
    __tablename__ = "external_exam_results"
    __business_prefix__ = "EXR"

    learner_id: Mapped[int] = mapped_column(
        ForeignKey("learners.id", ondelete="CASCADE"), index=True
    )
    exam_track: Mapped[str] = mapped_column(String(16), index=True)
    exam_date: Mapped[date] = mapped_column(Date)
    total_score: Mapped[Decimal] = mapped_column(Numeric(8, 2))
    score_scale: Mapped[str] = mapped_column(String(24))
    evidence_ref: Mapped[str | None] = mapped_column(Text, nullable=True)


@event.listens_for(Mapper, "after_insert")
def assign_business_number(mapper: Mapper[Any], connection: Connection, target: Any) -> None:
    prefix = getattr(type(target), "__business_prefix__", None)
    if not prefix or getattr(target, "business_no", None):
        return
    year = datetime.now(ZoneInfo("Asia/Shanghai")).year
    number = f"{prefix}-{year}-{target.id:04d}"
    table = mapper.local_table
    connection.execute(table.update().where(table.c.id == target.id).values(business_no=number))
    target.business_no = number
