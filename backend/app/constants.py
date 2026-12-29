"""考试方向、技能与状态等枚举的稳定 code。

面向用户的中文展示由前端 labels 统一映射，本模块只提供 code 与校验集合。
"""

EXAM_TRACKS = ("CET4", "CET6", "IELTS")
SKILLS = ("listening", "speaking", "reading", "writing", "vocabulary")
# 综合卷蓝图使用：一份前后测同时覆盖多个技能
SKILL_COMBINED = "combined"
BLUEPRINT_SKILLS = (*SKILLS, SKILL_COMBINED)

DIFFICULTIES = ("easy", "medium", "hard")
# 各技能可选的题型/题材，阅读页的“选词填空”复用词汇题
QUESTION_TYPES_BY_SKILL = {
    "reading": ("long_reading", "paragraph_matching"),
    "vocabulary": ("banked_cloze",),
    "listening": ("short_dialogue", "long_lecture"),
    "writing": ("argumentative", "expository", "applied_writing", "translation"),
}
PLAN_STATUSES = ("draft", "active", "paused", "completed", "cancelled")
ACTIVITY_STATUSES = ("pending", "in_progress", "completed", "skipped")
RESOURCE_ACCESS_METHODS = ("link", "hosted")
RESOURCE_PERMISSION_STATUSES = ("draft", "verified", "published", "rejected", "withdrawn")
# 资料来源：线上（全局资料目录）与线下（学习者自己上传的文档/照片）
RESOURCE_SOURCES = ("online", "offline")
CONTENT_TYPES = ("objective", "subjective", "listening")
ATTEMPT_STATUSES = ("graded", "pending_review")
MISTAKE_STATUSES = ("new", "reviewing", "cleared")
# 错题来源：线上（练习/测评自动收录）与线下（手动记录纸面错题）
MISTAKE_SOURCES = ("online", "offline")
VOCAB_STATUSES = ("new", "reviewing", "mastered")
TEST_PHASES = ("pre", "post")
FORM_VARIANTS = ("A", "B")
FORM_STATUSES = ("draft", "pilot", "approved", "retired", "needs_revision")

# 蓝图与试卷的量尺：四六级和雅思独立，不混算
SCALE_BY_TRACK = {"CET4": "CET4-710", "CET6": "CET6-710", "IELTS": "IELTS-9"}
