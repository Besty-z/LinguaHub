from datetime import date, datetime, timezone
from decimal import Decimal
from typing import Any

from sqlalchemy import (
    JSON,
    Boolean,
    Date,
    DateTime,
    ForeignKey,
    Integer,
    Numeric,
    String,
    Text,
    UniqueConstraint,
)
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column, relationship

from .db import Base


def now() -> datetime:
    return datetime.now(timezone.utc)


class TimestampMixin:
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now, nullable=False
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now, onupdate=now, nullable=False
    )


class JourneyRun(TimestampMixin, Base):
    __tablename__ = "journey_runs"

    id: Mapped[int] = mapped_column(primary_key=True)
    run_no: Mapped[str] = mapped_column(String(32), unique=True, nullable=False)
    learner_id: Mapped[int] = mapped_column(
        ForeignKey("learners.id", ondelete="CASCADE"), nullable=False, index=True
    )
    scene_no: Mapped[str] = mapped_column(String(24), nullable=False)
    mode: Mapped[str] = mapped_column(String(12), nullable=False)
    parent_id: Mapped[int | None] = mapped_column(
        ForeignKey("journey_runs.id", ondelete="CASCADE"), unique=True
    )
    snapshot: Mapped[dict[str, Any]] = mapped_column(JSONB, nullable=False)
    answers: Mapped[list[dict[str, Any]]] = mapped_column(JSONB, default=list, nullable=False)
    completed_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))


class NumberSequence(Base):
    """业务编号序列：按前缀 + 年份递增，保证 {前缀}-{年}-{4位序号} 唯一。"""

    __tablename__ = "number_sequences"

    prefix: Mapped[str] = mapped_column(String(8), primary_key=True)
    year: Mapped[int] = mapped_column(Integer, primary_key=True)
    last_value: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class Learner(TimestampMixin, Base):
    __tablename__ = "learners"
    __table_args__ = (UniqueConstraint("email", name="ux_learners_email"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    learner_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    display_name: Mapped[str] = mapped_column(String(64), nullable=False)
    email: Mapped[str | None] = mapped_column(String(254), nullable=True)
    password_salt: Mapped[str | None] = mapped_column(String(64), nullable=True)
    password_hash: Mapped[str | None] = mapped_column(String(128), nullable=True)
    auth_version: Mapped[int] = mapped_column(Integer, nullable=False, default=0)


class WechatIdentity(TimestampMixin, Base):
    """Pure identity association; never persist WeChat session keys."""

    __tablename__ = "wechat_identities"
    __table_args__ = (
        UniqueConstraint("appid", "openid", name="ux_wechat_app_openid"),
        UniqueConstraint("appid", "learner_id", name="ux_wechat_app_learner"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    appid: Mapped[str] = mapped_column(String(64), nullable=False)
    openid: Mapped[str] = mapped_column(String(128), nullable=False)
    learner_id: Mapped[int] = mapped_column(
        ForeignKey("learners.id", ondelete="CASCADE"), nullable=False, index=True
    )


class PasswordResetToken(TimestampMixin, Base):
    __tablename__ = "password_reset_tokens"

    id: Mapped[int] = mapped_column(primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True, nullable=False)
    learner_id: Mapped[int] = mapped_column(
        ForeignKey("learners.id", ondelete="CASCADE"), nullable=False, index=True
    )
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False)
    used_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)


class AuthRateLimit(Base):
    __tablename__ = "auth_rate_limits"

    action: Mapped[str] = mapped_column(String(32), primary_key=True)
    bucket_hash: Mapped[str] = mapped_column(String(64), primary_key=True)
    window_started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), nullable=False, index=True)
    request_count: Mapped[int] = mapped_column(Integer, nullable=False)


class LearnerStudyDay(TimestampMixin, Base):
    """One idempotent learning check-in per learner and calendar day."""

    __tablename__ = "learner_study_days"
    __table_args__ = (
        UniqueConstraint("learner_id", "study_date", name="ux_learner_study_day"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    study_day_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    learner_id: Mapped[int] = mapped_column(ForeignKey("learners.id", ondelete="CASCADE"), nullable=False, index=True)
    study_date: Mapped[date] = mapped_column(Date, nullable=False, index=True)
    minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    points: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    source: Mapped[str] = mapped_column(String(24), nullable=False, default="check_in")


class LearningPlan(TimestampMixin, Base):
    __tablename__ = "learning_plans"

    id: Mapped[int] = mapped_column(primary_key=True)
    plan_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    learner_id: Mapped[int] = mapped_column(ForeignKey("learners.id"), nullable=False)
    exam_track: Mapped[str] = mapped_column(String(8), nullable=False)
    start_level: Mapped[str] = mapped_column(String(32), nullable=False)
    target_score: Mapped[Decimal] = mapped_column(Numeric(6, 1), nullable=False)
    daily_minutes: Mapped[int] = mapped_column(Integer, nullable=False, default=60)
    scale_id: Mapped[str] = mapped_column(String(24), nullable=False)
    start_date: Mapped[date] = mapped_column(Date, nullable=False)
    end_date: Mapped[date] = mapped_column(Date, nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="active")

    activities: Mapped[list["PlanActivity"]] = relationship(
        back_populates="plan", order_by="PlanActivity.sort_order"
    )


class PlanActivity(TimestampMixin, Base):
    __tablename__ = "plan_activities"

    id: Mapped[int] = mapped_column(primary_key=True)
    activity_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    plan_id: Mapped[int] = mapped_column(ForeignKey("learning_plans.id"), nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    skill_type: Mapped[str] = mapped_column(String(16), nullable=False)
    scheduled_date: Mapped[date | None] = mapped_column(Date, nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="pending")
    skip_reason: Mapped[str | None] = mapped_column(String(200), nullable=True)
    # 完成来源：manual（手动标记）/ practice（真实练习自动完成）
    completion_source: Mapped[str | None] = mapped_column(String(16), nullable=True)
    # 是否达标：做完不等于掌握，分数低也保留完成记录
    achieved: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    sort_order: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    plan: Mapped[LearningPlan] = relationship(back_populates="activities")


class Resource(TimestampMixin, Base):
    __tablename__ = "resources"

    id: Mapped[int] = mapped_column(primary_key=True)
    resource_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(160), nullable=False)
    summary: Mapped[str] = mapped_column(Text, nullable=False, default="")
    source_name: Mapped[str] = mapped_column(String(120), nullable=False)
    source_url: Mapped[str | None] = mapped_column(String(500), nullable=True)
    exam_tracks: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    skill_types: Mapped[list[str]] = mapped_column(JSONB, nullable=False, default=list)
    level_range: Mapped[str | None] = mapped_column(String(60), nullable=True)
    format: Mapped[str] = mapped_column(String(40), nullable=False, default="在线链接")
    access_method: Mapped[str] = mapped_column(String(12), nullable=False, default="link")
    permission_status: Mapped[str] = mapped_column(
        String(16), nullable=False, default="verified"
    )
    permission_note: Mapped[str | None] = mapped_column(String(300), nullable=True)
    # 资料来源：online（全局目录）/ offline（学习者自己上传的线下资料）
    source: Mapped[str] = mapped_column(String(8), nullable=False, default="online")
    # 线下资料归属学习者；线上资料为全局目录，此字段为空
    learner_id: Mapped[int | None] = mapped_column(
        ForeignKey("learners.id", ondelete="CASCADE"), nullable=True, index=True
    )
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    file_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    file_name: Mapped[str | None] = mapped_column(String(160), nullable=True)
    # 附件类型：image / pdf
    file_kind: Mapped[str | None] = mapped_column(String(16), nullable=True)
    pinned: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)


class ExerciseQuestion(TimestampMixin, Base):
    __tablename__ = "exercise_questions"

    id: Mapped[int] = mapped_column(primary_key=True)
    question_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    resource_id: Mapped[int | None] = mapped_column(
        ForeignKey("resources.id"), nullable=True
    )
    exam_track: Mapped[str] = mapped_column(String(8), nullable=False)
    skill_type: Mapped[str] = mapped_column(String(16), nullable=False)
    difficulty: Mapped[str] = mapped_column(String(8), nullable=False, default="medium")
    question_type: Mapped[str | None] = mapped_column(String(24), nullable=True)
    translation: Mapped[str | None] = mapped_column(Text, nullable=True)
    knowledge_tags: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    content_type: Mapped[str] = mapped_column(String(16), nullable=False, default="objective")
    prompt: Mapped[str] = mapped_column(Text, nullable=False)
    passage: Mapped[str | None] = mapped_column(Text, nullable=True)
    options: Mapped[list[dict[str, Any]]] = mapped_column(JSON, nullable=False, default=list)
    answer_key: Mapped[str | None] = mapped_column(String(64), nullable=True)
    explanation: Mapped[str | None] = mapped_column(Text, nullable=True)
    score_value: Mapped[Decimal] = mapped_column(
        Numeric(6, 1), nullable=False, default=Decimal("1.0")
    )
    audio_url: Mapped[str | None] = mapped_column(String(300), nullable=True)
    segments: Mapped[list[dict[str, Any]]] = mapped_column(
        JSON, nullable=False, default=list
    )
    guiding_points: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)

    resource: Mapped["Resource | None"] = relationship()


class PracticeAttempt(TimestampMixin, Base):
    __tablename__ = "practice_attempts"

    id: Mapped[int] = mapped_column(primary_key=True)
    attempt_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    learner_id: Mapped[int] = mapped_column(ForeignKey("learners.id"), nullable=False)
    question_id: Mapped[int] = mapped_column(
        ForeignKey("exercise_questions.id"), nullable=False
    )
    answer: Mapped[str | None] = mapped_column(Text, nullable=True)
    is_correct: Mapped[bool | None] = mapped_column(Boolean, nullable=True)
    score: Mapped[Decimal | None] = mapped_column(Numeric(6, 1), nullable=True)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="graded")
    submitted_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now, nullable=False
    )


class WritingAiScoreRecord(TimestampMixin, Base):
    """Append-only formative AI score for a learner's writing practice attempt."""

    __tablename__ = "writing_ai_score_records"
    __table_args__ = (
        UniqueConstraint("score_no", name="ux_writing_ai_score_records_no"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    score_no: Mapped[str] = mapped_column(String(24), nullable=False)
    attempt_id: Mapped[int] = mapped_column(
        ForeignKey("practice_attempts.id", ondelete="CASCADE"), nullable=False, index=True
    )
    learner_id: Mapped[int] = mapped_column(
        ForeignKey("learners.id", ondelete="CASCADE"), nullable=False, index=True
    )
    question_id: Mapped[int] = mapped_column(
        ForeignKey("exercise_questions.id", ondelete="CASCADE"), nullable=False
    )
    total_score: Mapped[Decimal] = mapped_column(Numeric(6, 1), nullable=False)
    max_score: Mapped[Decimal] = mapped_column(Numeric(6, 1), nullable=False)
    dimension_feedback: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False)
    strengths: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    improvements: Mapped[list[str]] = mapped_column(JSON, nullable=False)
    model_id: Mapped[str] = mapped_column(String(100), nullable=False)
    prompt_version: Mapped[str] = mapped_column(String(64), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="valid")


class SpeakingSession(TimestampMixin, Base):
    __tablename__ = "speaking_sessions"

    id: Mapped[int] = mapped_column(primary_key=True)
    session_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    learner_id: Mapped[int] = mapped_column(ForeignKey("learners.id"), nullable=False, index=True)
    scenario_code: Mapped[str] = mapped_column(String(32), nullable=False)
    topic: Mapped[str | None] = mapped_column(String(200), nullable=True)
    exam_track: Mapped[str | None] = mapped_column(String(8), nullable=True)
    difficulty: Mapped[str] = mapped_column(String(16), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="in_progress")
    started_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=now, nullable=False)
    ended_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True), nullable=True)

    turns: Mapped[list["SpeakingTurn"]] = relationship(
        back_populates="session", order_by="SpeakingTurn.sequence_no", cascade="all, delete-orphan"
    )
    feedback: Mapped[list["SpeakingFeedback"]] = relationship(
        back_populates="session", order_by="SpeakingFeedback.created_at", cascade="all, delete-orphan"
    )


class SpeakingTurn(TimestampMixin, Base):
    __tablename__ = "speaking_turns"
    __table_args__ = (UniqueConstraint("session_id", "sequence_no", name="ux_speaking_turn_sequence"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    turn_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    session_id: Mapped[int] = mapped_column(ForeignKey("speaking_sessions.id"), nullable=False, index=True)
    sequence_no: Mapped[int] = mapped_column(Integer, nullable=False)
    speaker: Mapped[str] = mapped_column(String(16), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    input_source: Mapped[str] = mapped_column(String(32), nullable=False, default="text")
    model_id: Mapped[str | None] = mapped_column(String(120), nullable=True)
    response_mode: Mapped[str] = mapped_column(String(16), nullable=False, default="learning")
    chinese_help: Mapped[bool] = mapped_column(Boolean, nullable=False, default=True)
    cache_key: Mapped[str | None] = mapped_column(String(64), nullable=True, index=True)
    cache_hit: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)

    session: Mapped[SpeakingSession] = relationship(back_populates="turns")


class SpeakingFeedback(TimestampMixin, Base):
    __tablename__ = "speaking_feedback"

    id: Mapped[int] = mapped_column(primary_key=True)
    feedback_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    session_id: Mapped[int] = mapped_column(ForeignKey("speaking_sessions.id"), nullable=False, index=True)
    turn_id: Mapped[int | None] = mapped_column(ForeignKey("speaking_turns.id"), nullable=True)
    feedback_type: Mapped[str] = mapped_column(String(24), nullable=False)
    content: Mapped[str] = mapped_column(Text, nullable=False)
    model_id: Mapped[str] = mapped_column(String(120), nullable=False)
    prompt_version: Mapped[str] = mapped_column(String(40), nullable=False)

    session: Mapped[SpeakingSession] = relationship(back_populates="feedback")


class MistakeRecord(TimestampMixin, Base):
    __tablename__ = "mistake_records"
    __table_args__ = (UniqueConstraint("learner_id", "question_id", name="ux_mistake_learner_question"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    mistake_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    learner_id: Mapped[int] = mapped_column(ForeignKey("learners.id"), nullable=False)
    # 线上错题挂在题库题目上；线下错题（拍照上传的纸面错题）没有题库题目
    question_id: Mapped[int | None] = mapped_column(
        ForeignKey("exercise_questions.id"), nullable=True
    )
    # 错题来源：online（练习/测评答错自动收录）/ offline（手动记录线下错题）
    source: Mapped[str] = mapped_column(String(8), nullable=False, default="online")
    title: Mapped[str | None] = mapped_column(String(120), nullable=True)
    skill_type: Mapped[str | None] = mapped_column(String(16), nullable=True)
    note: Mapped[str | None] = mapped_column(Text, nullable=True)
    photo_url: Mapped[str | None] = mapped_column(String(255), nullable=True)
    # 置顶：置顶的错题排在列表最前
    pinned: Mapped[bool] = mapped_column(Boolean, nullable=False, default=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="new")
    wrong_count: Mapped[int] = mapped_column(Integer, nullable=False, default=1)
    last_reviewed_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    question: Mapped[ExerciseQuestion | None] = relationship()


class VocabularyEntry(TimestampMixin, Base):
    __tablename__ = "vocabulary_entries"

    id: Mapped[int] = mapped_column(primary_key=True)
    vocabulary_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    lemma: Mapped[str] = mapped_column(String(64), nullable=False, index=True)
    phonetic: Mapped[str | None] = mapped_column(String(80), nullable=True)
    part_of_speech: Mapped[str | None] = mapped_column(String(40), nullable=True)
    definitions: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    examples: Mapped[list[str]] = mapped_column(JSON, nullable=False, default=list)
    source: Mapped[str] = mapped_column(String(120), nullable=False)
    # 适用考试方向，逗号分隔：CET4,CET6,IELTS
    exam_tracks: Mapped[str] = mapped_column(String(40), nullable=False, default="")
    # 词频：high / medium / low
    frequency: Mapped[str] = mapped_column(String(8), nullable=False, default="medium")


class LearnerVocabulary(TimestampMixin, Base):
    __tablename__ = "learner_vocabulary"
    __table_args__ = (
        UniqueConstraint("learner_id", "vocabulary_id", name="ux_lv_learner_vocabulary"),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    learner_id: Mapped[int] = mapped_column(ForeignKey("learners.id"), nullable=False)
    vocabulary_id: Mapped[int] = mapped_column(
        ForeignKey("vocabulary_entries.id"), nullable=False
    )
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="new")
    saved_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now, nullable=False
    )
    next_review_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )


class AssessmentBlueprint(TimestampMixin, Base):
    __tablename__ = "assessment_blueprints"

    id: Mapped[int] = mapped_column(primary_key=True)
    blueprint_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    title: Mapped[str] = mapped_column(String(120), nullable=False)
    exam_track: Mapped[str] = mapped_column(String(8), nullable=False)
    version: Mapped[str] = mapped_column(String(24), nullable=False)
    skill_type: Mapped[str] = mapped_column(String(16), nullable=False, default="combined")
    question_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)
    total_points: Mapped[Decimal] = mapped_column(Numeric(6, 1), nullable=False)
    duration_minutes: Mapped[int] = mapped_column(Integer, nullable=False)
    rubric_version: Mapped[str] = mapped_column(String(32), nullable=False)

    forms: Mapped[list["TestForm"]] = relationship(back_populates="blueprint")


class TestForm(TimestampMixin, Base):
    __tablename__ = "test_forms"

    id: Mapped[int] = mapped_column(primary_key=True)
    form_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    blueprint_id: Mapped[int] = mapped_column(
        ForeignKey("assessment_blueprints.id"), nullable=False
    )
    variant: Mapped[str] = mapped_column(String(1), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="approved")
    difficulty_profile: Mapped[dict[str, Any]] = mapped_column(
        JSON, nullable=False, default=dict
    )
    approved_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    blueprint: Mapped[AssessmentBlueprint] = relationship(back_populates="forms")


class TestFormQuestion(Base):
    __tablename__ = "test_form_questions"
    __table_args__ = (UniqueConstraint("test_form_id", "position", name="ux_form_position"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    test_form_id: Mapped[int] = mapped_column(ForeignKey("test_forms.id"), nullable=False)
    question_id: Mapped[int] = mapped_column(
        ForeignKey("exercise_questions.id"), nullable=False
    )
    position: Mapped[int] = mapped_column(Integer, nullable=False)
    points: Mapped[Decimal] = mapped_column(Numeric(6, 1), nullable=False)

    question: Mapped[ExerciseQuestion] = relationship()


class TestAttempt(TimestampMixin, Base):
    __tablename__ = "test_attempts"

    id: Mapped[int] = mapped_column(primary_key=True)
    test_attempt_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    learner_id: Mapped[int] = mapped_column(ForeignKey("learners.id"), nullable=False)
    plan_id: Mapped[int | None] = mapped_column(
        ForeignKey("learning_plans.id"), nullable=True
    )
    form_id: Mapped[int] = mapped_column(ForeignKey("test_forms.id"), nullable=False)
    phase: Mapped[str] = mapped_column(String(8), nullable=False)
    status: Mapped[str] = mapped_column(String(16), nullable=False, default="graded")
    total_score: Mapped[Decimal] = mapped_column(Numeric(6, 1), nullable=False, default=Decimal("0"))
    scale_id: Mapped[str] = mapped_column(String(24), nullable=False)
    rubric_version: Mapped[str] = mapped_column(String(32), nullable=False, default="")
    answers: Mapped[dict[str, Any]] = mapped_column(JSON, nullable=False, default=dict)
    started_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now, nullable=False
    )
    submitted_at: Mapped[datetime | None] = mapped_column(
        DateTime(timezone=True), nullable=True
    )

    form: Mapped[TestForm] = relationship()
    skill_scores: Mapped[list["SkillScore"]] = relationship(back_populates="attempt")


class SkillScore(Base):
    __tablename__ = "skill_scores"
    __table_args__ = (UniqueConstraint("attempt_id", "skill_type", name="ux_attempt_skill"),)

    id: Mapped[int] = mapped_column(primary_key=True)
    attempt_id: Mapped[int] = mapped_column(ForeignKey("test_attempts.id"), nullable=False)
    skill_type: Mapped[str] = mapped_column(String(16), nullable=False)
    score: Mapped[Decimal] = mapped_column(Numeric(6, 1), nullable=False)
    max_score: Mapped[Decimal] = mapped_column(Numeric(6, 1), nullable=False)
    scale_id: Mapped[str] = mapped_column(String(24), nullable=False)

    attempt: Mapped[TestAttempt] = relationship(back_populates="skill_scores")


class ExternalExamResult(TimestampMixin, Base):
    __tablename__ = "external_exam_results"

    id: Mapped[int] = mapped_column(primary_key=True)
    result_no: Mapped[str] = mapped_column(String(24), unique=True, nullable=False)
    learner_id: Mapped[int] = mapped_column(ForeignKey("learners.id"), nullable=False)
    exam_track: Mapped[str] = mapped_column(String(8), nullable=False)
    exam_date: Mapped[date] = mapped_column(Date, nullable=False)
    total_score: Mapped[Decimal] = mapped_column(Numeric(6, 1), nullable=False)
    scale_id: Mapped[str] = mapped_column(String(24), nullable=False)
    evidence_ref: Mapped[str | None] = mapped_column(String(200), nullable=True)
    note: Mapped[str | None] = mapped_column(String(300), nullable=True)


class ListeningMark(Base):
    """学习者为听力句段打的“问题句”标记；纯关联记录，豁免业务编号。"""

    __tablename__ = "listening_marks"
    __table_args__ = (
        UniqueConstraint(
            "learner_id", "question_id", "segment_position", name="ux_listening_mark"
        ),
    )

    id: Mapped[int] = mapped_column(primary_key=True)
    learner_id: Mapped[int] = mapped_column(ForeignKey("learners.id"), nullable=False)
    question_id: Mapped[int] = mapped_column(
        ForeignKey("exercise_questions.id"), nullable=False
    )
    segment_position: Mapped[int] = mapped_column(Integer, nullable=False)
    note: Mapped[str | None] = mapped_column(String(300), nullable=True)
    marked_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True), default=now, nullable=False
    )
