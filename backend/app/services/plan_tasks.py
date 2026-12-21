"""把计划活动翻译成“现在该做什么”：具体内容、预计耗时、完成条件、推荐原因与直达链接。

计划表里只存标题与技能，这里在读取时结合学习者的真实练习与错题数据补全，
避免前端只显示一句“阅读限时训练”而没有可点的入口。

同一个计划里同一技能的数据只查一次（`TaskContext` 缓存），避免按活动逐条重复查库。
"""

from datetime import datetime, timezone

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from ..models import (
    ExerciseQuestion,
    Learner,
    LearnerVocabulary,
    LearningPlan,
    MistakeRecord,
    PlanActivity,
    PracticeAttempt,
)

# 每个技能：页面标题、具体做什么、基准耗时（分钟）、完成条件、落地页
SKILL_FOCUS = {
    "listening": "听力精听",
    "speaking": "口语表达",
    "reading": "阅读专项",
    "writing": "写作专项",
    "vocabulary": "词汇巩固",
}
SKILL_DETAIL = {
    "listening": "精听 1 段音频，抓转折与数字信息",
    "speaking": "就 1 个话题连续说 60 秒",
    "reading": "完成 1 篇阅读，重点练定位题",
    "writing": "完成 1 篇作文（≥120 词）",
    "vocabulary": "学 15 个新词，5 个当天回顾",
}
SKILL_MINUTES = {
    "listening": 20,
    "speaking": 15,
    "reading": 15,
    "writing": 25,
    "vocabulary": 10,
}
SKILL_COMPLETION = {
    "listening": "提交 1 道听力题并看原文",
    "speaking": "提交 1 次口语作答记录",
    "reading": "提交 1 道阅读题并看解析",
    "writing": "提交 1 篇作文，可再生成 AI 反馈",
    "vocabulary": "新词进生词本并复习一轮",
}
SKILL_PATH = {
    "listening": "/practice/listening",
    "speaking": "/practice/speaking",
    "reading": "/practice/reading",
    "writing": "/practice/writing",
    "vocabulary": "/vocabulary/review",
}


def effective_minutes(daily_minutes: int, skill: str) -> int:
    """单项任务实际占用的分钟数：不超过每日时长，也不少于 10 分钟。"""
    return max(10, min(SKILL_MINUTES[skill], daily_minutes))


def _pick_question(
    db: Session, learner: Learner, exam_track: str, skill: str
) -> ExerciseQuestion | None:
    """优先推没做过的题；全做过时推最近做过的那道，用于“继续学习”。"""
    answered = select(PracticeAttempt.question_id).where(
        PracticeAttempt.learner_id == learner.id
    )
    question = db.execute(
        select(ExerciseQuestion)
        .where(
            ExerciseQuestion.skill_type == skill,
            ExerciseQuestion.exam_track == exam_track,
            ExerciseQuestion.id.not_in(answered),
        )
        .order_by(ExerciseQuestion.id)
    ).scalars().first()
    if question is not None:
        return question
    return db.execute(
        select(ExerciseQuestion)
        .join(PracticeAttempt, PracticeAttempt.question_id == ExerciseQuestion.id)
        .where(
            ExerciseQuestion.skill_type == skill,
            ExerciseQuestion.exam_track == exam_track,
            PracticeAttempt.learner_id == learner.id,
        )
        .order_by(PracticeAttempt.created_at.desc(), PracticeAttempt.id.desc())
    ).scalars().first()


def _wrong_count(db: Session, learner: Learner, skill: str) -> int:
    return db.execute(
        select(func.count(MistakeRecord.id))
        .join(ExerciseQuestion, MistakeRecord.question_id == ExerciseQuestion.id)
        .where(
            MistakeRecord.learner_id == learner.id,
            MistakeRecord.status.in_(("new", "reviewing")),
            ExerciseQuestion.skill_type == skill,
        )
    ).scalar_one()


def _due_word_count(db: Session, learner: Learner) -> int:
    return db.execute(
        select(func.count(LearnerVocabulary.id)).where(
            LearnerVocabulary.learner_id == learner.id,
            LearnerVocabulary.status.in_(("new", "reviewing")),
            LearnerVocabulary.next_review_at.is_not(None),
            LearnerVocabulary.next_review_at <= datetime.now(timezone.utc),
        )
    ).scalar_one()


def _reason(db: Session, learner: Learner, skill: str) -> str:
    """推荐原因只引用真实数据：到期复习 > 错题待消化 > 已有练习记录 > 首次安排。"""
    if skill == "vocabulary":
        due = _due_word_count(db, learner)
        if due:
            return f"有 {due} 个生词到期复习，先巩固词汇"
    wrong = _wrong_count(db, learner, skill)
    if wrong:
        return f"近期有 {wrong} 道错题待消化，先补这个专项"
    done = db.execute(
        select(func.count(PracticeAttempt.id))
        .join(ExerciseQuestion, PracticeAttempt.question_id == ExerciseQuestion.id)
        .where(
            PracticeAttempt.learner_id == learner.id,
            ExerciseQuestion.skill_type == skill,
        )
    ).scalar_one()
    if done:
        return "已练过这个专项，按计划继续推进"
    return "首次安排，先完整做一次"


def _saved_word_count(db: Session, learner: Learner) -> int:
    return db.execute(
        select(func.count(LearnerVocabulary.id)).where(
            LearnerVocabulary.learner_id == learner.id
        )
    ).scalar_one()


class TaskContext:
    """一次请求内的技能级缓存：同一技能只查一次题、错题与推荐原因。"""

    def __init__(self, db: Session, learner: Learner, plan: LearningPlan) -> None:
        self.db = db
        self.learner = learner
        self.plan = plan
        self._cache: dict[str, dict] = {}

    def _skill_data(self, skill: str) -> dict:
        cached = self._cache.get(skill)
        if cached is not None:
            return cached
        question = (
            None
            if skill == "vocabulary"
            else _pick_question(self.db, self.learner, self.plan.exam_track, skill)
        )
        if question is not None:
            practiced = (
                self.db.execute(
                    select(func.count(PracticeAttempt.id)).where(
                        PracticeAttempt.learner_id == self.learner.id,
                        PracticeAttempt.question_id == question.id,
                    )
                ).scalar_one()
                > 0
            )
        else:
            practiced = _saved_word_count(self.db, self.learner) > 0

        href = SKILL_PATH[skill]
        if question is not None:
            href = f"{href}?question={question.question_no}&track={self.plan.exam_track}"

        data = {
            "question": question,
            "practiced": practiced,
            "href": href,
            "reason": _reason(self.db, self.learner, skill),
        }
        self._cache[skill] = data
        return data

    def payload(self, activity: PlanActivity) -> dict:
        skill = activity.skill_type
        data = self._skill_data(skill)
        question = data["question"]
        started = activity.status == "in_progress" or data["practiced"]

        week = None
        if activity.scheduled_date is not None:
            week = max(0, (activity.scheduled_date - self.plan.start_date).days // 7) + 1

        return {
            "id": activity.activity_no,
            "title": activity.title,
            "skill": skill.upper(),
            "done": activity.status == "completed",
            "status": activity.status,
            "skipReason": activity.skip_reason,
            "completionSource": activity.completion_source,
            "achieved": bool(activity.achieved),
            "focus": SKILL_FOCUS[skill],
            "detail": SKILL_DETAIL[skill],
            "minutes": effective_minutes(self.plan.daily_minutes, skill),
            "completion": SKILL_COMPLETION[skill],
            "reason": data["reason"],
            "actionLabel": "继续学习" if started else "开始学习",
            "href": data["href"],
            "questionNo": question.question_no if question else None,
            "week": week,
            "scheduledDate": activity.scheduled_date,
        }


def activity_payload(
    db: Session, learner: Learner, plan: LearningPlan, activity: PlanActivity
) -> dict:
    return TaskContext(db, learner, plan).payload(activity)
