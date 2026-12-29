import re
from datetime import date, datetime
from decimal import Decimal
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

ExamTrack = Literal["CET4", "CET6", "IELTS"]
SkillType = Literal["listening", "speaking", "reading", "writing", "vocabulary", "combined"]
Phase = Literal["pre", "post"]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class MeOut(ORMModel):
    learner_no: str
    display_name: str


class RegisterIn(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=8, max_length=128)
    display_name: str = Field(min_length=1, max_length=64)

    @model_validator(mode="after")
    def normalize_and_validate(self) -> "RegisterIn":
        self.email = self.email.strip().lower()
        self.display_name = self.display_name.strip()
        if not self.display_name:
            raise ValueError("请填写昵称")
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", self.email):
            raise ValueError("请输入有效的邮箱地址")
        return self


class LoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=254)
    password: str = Field(min_length=1, max_length=128)


class PasswordResetRequestIn(BaseModel):
    email: str = Field(min_length=3, max_length=254)

    @model_validator(mode="after")
    def normalize_email(self) -> "PasswordResetRequestIn":
        self.email = self.email.strip().lower()
        if not re.fullmatch(r"[^@\s]+@[^@\s]+\.[^@\s]+", self.email):
            raise ValueError("请输入有效的邮箱地址")
        return self


class PasswordResetConfirmIn(BaseModel):
    token: str = Field(min_length=20, max_length=256)
    new_password: str = Field(min_length=8, max_length=128)


class PasswordResetRequestOut(BaseModel):
    message: str
    debug_token: str | None = None


class AuthOut(BaseModel):
    access_token: str
    token_type: Literal["bearer"] = "bearer"
    learner_no: str
    display_name: str
    email: str


class StudyCheckInIn(BaseModel):
    minutes: int = Field(default=30, ge=1, le=600)


class SpeakingSessionCreateIn(BaseModel):
    scenario_code: Literal["daily", "campus", "travel", "interview", "cet_topic", "ielts_topic", "free"]
    topic: str | None = Field(default=None, max_length=200)
    exam_track: ExamTrack | None = None
    difficulty: Literal["beginner", "intermediate", "advanced"]


class SpeakingMessageIn(BaseModel):
    content: str = Field(min_length=1, max_length=4000)
    input_source: Literal["text", "confirmed_asr_transcript"] = "text"
    response_mode: Literal["concise", "learning", "agent"] = "concise"
    chinese_help: bool = True
    regenerate: bool = False

    @model_validator(mode="after")
    def validate_content(self) -> "SpeakingMessageIn":
        if not self.content.strip():
            raise ValueError("请输入英文表达")
        return self


class SpeakingSessionOut(BaseModel):
    session_no: str
    scenario_code: str
    topic: str | None
    exam_track: ExamTrack | None
    difficulty: str
    status: str
    started_at: datetime
    ended_at: datetime | None


class SpeakingTurnOut(BaseModel):
    turn_no: str
    sequence_no: int
    speaker: str
    content: str
    created_at: datetime


class SpeakingFeedbackOut(BaseModel):
    feedback_no: str
    feedback_type: str
    content: str
    model_id: str
    prompt_version: str
    created_at: datetime


class SpeakingSessionDetailOut(SpeakingSessionOut):
    turns: list[SpeakingTurnOut]
    feedback: list[SpeakingFeedbackOut]


class SpeakingScoreDimension(BaseModel):
    model_config = ConfigDict(extra="forbid")

    score: int = Field(ge=0, le=5)
    evidence: str = Field(min_length=1, max_length=500)


class SpeakingScoreOut(BaseModel):
    model_config = ConfigDict(extra="forbid")

    task_completion: SpeakingScoreDimension
    vocabulary: SpeakingScoreDimension
    grammar: SpeakingScoreDimension
    coherence: SpeakingScoreDimension
    strengths: list[str] = Field(min_length=1, max_length=4)
    improvements: list[str] = Field(min_length=1, max_length=5)
    sample_notice: str = Field(max_length=300)


class PlanCreateIn(BaseModel):
    exam: ExamTrack
    startLevel: str = Field(min_length=1, max_length=32)
    targetScore: Decimal = Field(gt=0)
    weeks: int = Field(ge=1, le=52)
    dailyMinutes: int = Field(ge=15, le=600)

    @model_validator(mode="after")
    def validate_score_scale(self) -> "PlanCreateIn":
        if not self.startLevel.strip():
            raise ValueError("请填写英语起点")
        maximum = Decimal("9") if self.exam == "IELTS" else Decimal("710")
        minimum = Decimal("0") if self.exam == "IELTS" else Decimal("220")
        if self.targetScore < minimum:
            raise ValueError("目标分数低于当前考试量尺下限")
        if self.targetScore > maximum:
            raise ValueError("目标分数超出当前考试量尺")
        if self.exam == "IELTS" and self.targetScore * 2 != (
            self.targetScore * 2
        ).to_integral_value():
            raise ValueError("雅思目标分数按 0.5 分递增")
        if self.exam != "IELTS" and self.targetScore != self.targetScore.to_integral_value():
            raise ValueError("四六级目标分数必须为整数")
        return self


class PlanUpdateIn(BaseModel):
    exam: ExamTrack | None = None
    startLevel: str | None = Field(default=None, min_length=1, max_length=32)
    targetScore: Decimal | None = Field(default=None, gt=0)
    weeks: int | None = Field(default=None, ge=1, le=52)
    dailyMinutes: int | None = Field(default=None, ge=15, le=600)
    status: Literal["Draft", "Active", "Paused", "Completed", "Cancelled"] | None = None


class PlanOut(BaseModel):
    exam: ExamTrack
    startLevel: str
    targetScore: float
    weeks: int
    dailyMinutes: int
    planNo: str
    status: Literal["Draft", "Active", "Paused", "Completed", "Cancelled"]
    createdAt: datetime


class PlanActivityCreateIn(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    skill: Literal["LISTENING", "SPEAKING", "READING", "WRITING", "VOCABULARY"]
    scheduledDate: date | None = None
    sortOrder: int = Field(default=0, ge=0)


class PlanActivityStatusIn(BaseModel):
    status: Literal["pending", "in_progress", "completed", "skipped"] | None = None
    # 跳过原因（status=skipped 时记录，便于回顾“为什么没做完”）
    reason: str | None = Field(default=None, max_length=200)
    # 顺延：把未完成任务改到新的日期
    scheduledDate: date | None = None
    # 自定义学习内容：改标题或换技能
    title: str | None = Field(default=None, max_length=120)
    skill: Literal["LISTENING", "SPEAKING", "READING", "WRITING", "VOCABULARY"] | None = None


class PlanTrimTodayIn(BaseModel):
    minutes: int = Field(ge=5, le=600)


class PlanActivityOut(BaseModel):
    id: str
    title: str
    skill: Literal["LISTENING", "SPEAKING", "READING", "WRITING", "VOCABULARY"]
    done: bool
    status: Literal["pending", "in_progress", "completed", "skipped"]
    skipReason: str | None = None
    completionSource: Literal["manual", "practice"] | None = None
    achieved: bool = False
    focus: str
    detail: str
    minutes: int
    completion: str
    reason: str
    actionLabel: str
    href: str
    questionNo: str | None = None
    week: int | None = None
    scheduledDate: date | None = None


class SegmentOut(BaseModel):
    position: int
    start_ms: int
    end_ms: int
    text: str


class OptionOut(BaseModel):
    key: str
    text: str


class QuestionOut(BaseModel):
    question_no: str
    exam_track: ExamTrack
    skill_type: SkillType
    difficulty: str
    question_type: str | None = None
    translation: str | None = None
    content_type: str
    prompt: str
    passage: str | None = None
    options: list[OptionOut] = Field(default_factory=list)
    knowledge_tags: list[str] = Field(default_factory=list)
    score_value: float
    audio_url: str | None = None
    segments: list[SegmentOut] = Field(default_factory=list)
    guiding_points: list[str] = Field(default_factory=list)
    resource_no: str | None = None
    resource_title: str | None = None


class MistakeQuestionOut(QuestionOut):
    answer_key: str | None = None
    explanation: str | None = None


class ResourceOut(BaseModel):
    resource_no: str
    title: str
    summary: str
    source_name: str
    source_url: str | None
    exam_tracks: list[str]
    skill_types: list[str]
    level_range: str | None
    format: str
    access_method: str
    permission_status: str
    permission_note: str | None
    question_count: int = 0
    # 资料来源：online（全局目录）/ offline（学习者自己上传的线下资料）
    source: Literal["online", "offline"] = "online"
    pinned: bool = False
    # 以下字段仅线下资料有值
    note: str | None = None
    file_url: str | None = None
    file_name: str | None = None
    file_kind: Literal["image", "pdf"] | None = None
    created_at: datetime | None = None


class ResourceOfflineIn(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    note: str | None = Field(default=None, max_length=4000)
    skill_types: list[str] = Field(default_factory=list, max_length=5)
    exam_tracks: list[str] = Field(default_factory=list, max_length=3)
    file_url: str | None = Field(default=None, max_length=255)
    file_name: str | None = Field(default=None, max_length=160)
    file_kind: Literal["image", "pdf"] | None = None


class ResourceUpdateIn(BaseModel):
    title: str | None = Field(default=None, max_length=160)
    note: str | None = Field(default=None, max_length=4000)
    skill_types: list[str] | None = Field(default=None, max_length=5)
    exam_tracks: list[str] | None = Field(default=None, max_length=3)
    pinned: bool | None = None


class ResourceFileOut(BaseModel):
    file_url: str
    file_name: str
    file_kind: Literal["image", "pdf"]


class PracticeSubmitIn(BaseModel):
    answer: str = Field(min_length=0, max_length=4000)


class PracticeResultOut(BaseModel):
    attempt_no: str
    question_no: str
    status: str
    is_correct: bool | None
    score: float | None
    score_value: float
    answer_key: str | None
    explanation: str | None
    mistake_no: str | None = None
    message: str


class WritingDimensionScore(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    score: int = Field(ge=0, le=5)
    evidence: str = Field(min_length=1, max_length=500)
    suggestion: str = Field(min_length=1, max_length=500)


class WritingAiScoreGenerated(BaseModel):
    model_config = ConfigDict(extra="forbid", strict=True)

    content: WritingDimensionScore
    vocabulary: WritingDimensionScore
    grammar: WritingDimensionScore
    structure: WritingDimensionScore
    strengths: list[str] = Field(min_length=1, max_length=5)
    improvements: list[str] = Field(min_length=1, max_length=5)


class WritingAiScoreOut(BaseModel):
    score_no: str
    attempt_no: str
    total_score: float
    max_score: float
    dimension_feedback: dict[str, WritingDimensionScore]
    strengths: list[str]
    improvements: list[str]
    model_id: str
    prompt_version: str
    created_at: datetime


class ListeningMarkIn(BaseModel):
    segment_position: int = Field(ge=0)
    marked: bool
    note: str | None = Field(default=None, max_length=300)


class ListeningMarkOut(BaseModel):
    segment_position: int
    note: str | None
    marked_at: datetime


class ListeningMarksOut(BaseModel):
    question_no: str
    marked_positions: list[int]
    marks: list[ListeningMarkOut]


class ListeningDetailOut(BaseModel):
    question: QuestionOut
    marked_positions: list[int]
    marks: list[ListeningMarkOut]


class VocabularyOut(BaseModel):
    vocabulary_no: str
    lemma: str
    phonetic: str | None
    part_of_speech: str | None
    definitions: list[str]
    examples: list[str]
    source: str
    exam_tracks: list[str] = []
    frequency: Literal["high", "medium", "low"] = "medium"
    saved: bool = False
    status: str | None = None


class VocabularyStatusIn(BaseModel):
    status: Literal["new", "reviewing", "mastered"]


class MistakeOut(BaseModel):
    mistake_no: str
    # 错题来源：online（练习/测评自动收录）/ offline（手动记录线下错题）
    source: Literal["online", "offline"]
    status: str
    wrong_count: int
    last_reviewed_at: datetime | None
    created_at: datetime
    # 以下字段仅线下错题有值
    title: str | None = None
    skill_type: str | None = None
    note: str | None = None
    photo_url: str | None = None
    pinned: bool = False
    # 线上错题带题库题目；线下错题没有题目
    question: MistakeQuestionOut | None = None


class MistakeRetryIn(BaseModel):
    answer: str = Field(min_length=0, max_length=4000)


class MistakeRetryOut(BaseModel):
    mistake_no: str
    status: str
    is_correct: bool
    answer_key: str | None
    explanation: str | None
    message: str


class MistakeUpdateIn(BaseModel):
    status: Literal["new", "reviewing", "cleared"] | None = None
    # 线下错题可补充维护的字段；线上错题只认 status
    title: str | None = Field(default=None, max_length=120)
    skill_type: str | None = Field(default=None, max_length=16)
    note: str | None = Field(default=None, max_length=4000)
    # 置顶：仅线下错题可设置
    pinned: bool | None = None


class MistakeOfflineIn(BaseModel):
    title: str = Field(min_length=1, max_length=120)
    skill_type: str = Field(min_length=1, max_length=16)
    note: str | None = Field(default=None, max_length=4000)
    photo_url: str | None = Field(default=None, max_length=255)


class MistakePhotoOut(BaseModel):
    photo_url: str


class BlueprintOut(ORMModel):
    blueprint_no: str
    title: str
    exam_track: ExamTrack
    version: str
    skill_type: SkillType
    question_count: int
    total_points: float
    duration_minutes: int
    rubric_version: str
    form_variants: list[str] = Field(default_factory=list)


class AssessmentQuestionOut(QuestionOut):
    position: int
    points: float


class SkillScoreOut(BaseModel):
    skill_type: str
    score: float
    max_score: float
    scale_id: str


class AttemptSummaryOut(BaseModel):
    test_attempt_no: str
    phase: Phase
    status: str
    total_score: float
    max_total: float
    scale_id: str
    rubric_version: str
    submitted_at: datetime | None
    skills: list[SkillScoreOut]
    pending_skills: list[str]


class AssessmentFormOut(BaseModel):
    blueprint: BlueprintOut
    form_no: str
    variant: str
    phase: Phase
    duration_minutes: int
    questions: list[AssessmentQuestionOut]
    latest_attempt: AttemptSummaryOut | None = None
    notice: str


class AnswerIn(BaseModel):
    question_no: str
    answer: str = Field(min_length=0, max_length=4000)


class AssessmentSubmitIn(BaseModel):
    answers: list[AnswerIn] = Field(default_factory=list)


class AttemptQuestionResult(BaseModel):
    question_no: str
    position: int
    skill_type: str
    prompt: str
    options: list[OptionOut]
    points: float
    answer: str | None
    answer_key: str | None
    is_correct: bool | None
    explanation: str | None
    content_type: str


class AttemptResultOut(AttemptSummaryOut):
    answers: list[AttemptQuestionResult]


class ProgressOut(BaseModel):
    exam_track: ExamTrack
    scale_id: str
    pre: AttemptSummaryOut | None
    post: AttemptSummaryOut | None
    delta: dict
    pending_skills: list[str]
    notice: str


class ExternalExamResultIn(BaseModel):
    exam_track: ExamTrack
    exam_date: date
    total_score: float = Field(ge=0)
    evidence_ref: str | None = Field(default=None, max_length=200)
    note: str | None = Field(default=None, max_length=300)


class ExternalExamResultOut(ORMModel):
    result_no: str
    exam_track: ExamTrack
    exam_date: date
    total_score: float
    scale_id: str
    evidence_ref: str | None
    note: str | None
    created_at: datetime


class ExerciseSetOut(BaseModel):
    resource: ResourceOut | None
    questions: list[QuestionOut]
