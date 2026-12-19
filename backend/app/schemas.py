from datetime import date, datetime
from decimal import Decimal
from typing import Any, Literal

from pydantic import BaseModel, ConfigDict, Field, model_validator

ExamTrack = Literal["CET4", "CET6", "IELTS"]
SkillType = Literal["listening", "speaking", "reading", "writing", "vocabulary"]


class ORMModel(BaseModel):
    model_config = ConfigDict(from_attributes=True)


class LearnerCreate(BaseModel):
    display_name: str = Field(min_length=1, max_length=80)


class LearnerRead(ORMModel):
    business_no: str
    display_name: str
    created_at: datetime


class PlanCreate(BaseModel):
    exam_track: ExamTrack
    start_level: str = Field(min_length=1, max_length=80)
    target_score: Decimal = Field(gt=0, le=1000)
    start_date: date
    end_date: date

    @model_validator(mode="after")
    def validate_period_and_scale(self) -> "PlanCreate":
        if self.end_date <= self.start_date:
            raise ValueError("结束日期必须晚于开始日期")
        if self.exam_track == "IELTS" and self.target_score > 9:
            raise ValueError("雅思目标分数不能超过 9")
        if (
            self.exam_track == "IELTS"
            and self.target_score * 2 != (self.target_score * 2).to_integral_value()
        ):
            raise ValueError("雅思目标分数按 0.5 分递增")
        if self.exam_track in {"CET4", "CET6"} and self.target_score > 710:
            raise ValueError("四六级目标分数不能超过 710")
        if (
            self.exam_track in {"CET4", "CET6"}
            and self.target_score != self.target_score.to_integral_value()
        ):
            raise ValueError("四六级目标分数必须为整数")
        return self

    @property
    def score_scale(self) -> str:
        return "IELTS_BAND" if self.exam_track == "IELTS" else "CET_710"


class PlanUpdate(BaseModel):
    start_level: str | None = Field(default=None, min_length=1, max_length=80)
    target_score: Decimal | None = Field(default=None, gt=0, le=1000)
    start_date: date | None = None
    end_date: date | None = None
    status: Literal["draft", "active", "paused", "completed", "cancelled"] | None = None


class PlanRead(ORMModel):
    business_no: str
    exam_track: str
    start_level: str
    target_score: Decimal
    score_scale: str
    start_date: date
    end_date: date
    status: str
    created_at: datetime


class PlanActivityCreate(BaseModel):
    title: str = Field(min_length=1, max_length=160)
    skill_type: SkillType
    scheduled_date: date | None = None
    sort_order: int = Field(default=0, ge=0)


class PlanActivityUpdate(BaseModel):
    status: Literal["pending", "in_progress", "completed", "skipped"]


class PlanActivityRead(ORMModel):
    business_no: str
    title: str
    skill_type: str
    scheduled_date: date | None
    status: str
    sort_order: int


class ResourceRead(ORMModel):
    business_no: str
    title: str
    source_name: str
    source_url: str | None
    exam_track: str
    skill_type: str
    level_range: str | None
    format: str
    access_method: str
    permission_status: str


class VocabularyCreate(BaseModel):
    lemma: str = Field(min_length=1, max_length=120)
    part_of_speech: str | None = Field(default=None, max_length=80)
    definition_zh: str = Field(min_length=1)
    example: str | None = None
    source: str = Field(min_length=1, max_length=160)


class VocabularyRead(ORMModel):
    business_no: str
    lemma: str
    part_of_speech: str | None
    definition_zh: str
    example: str | None
    source: str


class VocabularyStatusUpdate(BaseModel):
    status: Literal["new", "reviewing", "mastered"]


class AttemptCreate(BaseModel):
    answer: dict[str, Any] = Field(default_factory=dict)


class AttemptRead(ORMModel):
    business_no: str
    question_id: int
    is_correct: bool | None
    score: Decimal | None
    attempted_at: datetime


class TestAnswer(BaseModel):
    question_no: str
    answer: dict[str, Any]


class TestAttemptCreate(BaseModel):
    plan_no: str
    form_no: str
    phase: Literal["pre", "post"]
    answers: list[TestAnswer]


class TestAttemptRead(BaseModel):
    business_no: str
    phase: str
    status: str
    total_score: Decimal | None
    score_scale: str
    submitted_at: datetime | None
    skill_scores: list[dict[str, Any]]


class ExternalResultCreate(BaseModel):
    exam_track: ExamTrack
    exam_date: date
    total_score: Decimal = Field(gt=0, le=1000)
    evidence_ref: str | None = None

    @model_validator(mode="after")
    def validate_exam_scale(self) -> "ExternalResultCreate":
        if self.exam_track == "IELTS" and self.total_score > 9:
            raise ValueError("雅思成绩不能超过 9")
        if (
            self.exam_track == "IELTS"
            and self.total_score * 2 != (self.total_score * 2).to_integral_value()
        ):
            raise ValueError("雅思成绩按 0.5 分递增")
        if self.exam_track in {"CET4", "CET6"} and self.total_score > 710:
            raise ValueError("四六级成绩不能超过 710")
        if (
            self.exam_track in {"CET4", "CET6"}
            and self.total_score != self.total_score.to_integral_value()
        ):
            raise ValueError("四六级成绩必须为整数")
        return self


class ExternalResultRead(ORMModel):
    business_no: str
    exam_track: str
    exam_date: date
    total_score: Decimal
    score_scale: str
