"""Original, versioned, finite curriculum. No model calls or client-side scoring."""

import re
import unicodedata
from datetime import datetime, timedelta

VERSION = "journey-v1"
AUDIENCES = {"children": "童趣探索", "campus": "校园日常", "adult": "生活职场"}
LEVELS = {"starter": "轻松入门", "stretch": "进阶表达"}
PHASES = {"match": "词义配对", "build": "组句练习", "recall": "独立回忆", "transfer": "情境运用"}


def word(key, english, chinese, example, example_zh, prompt, answer, *accepted):
    return dict(key=key, english=english, chinese=chinese, example=example,
                example_zh=example_zh, transfer_prompt=prompt, transfer_answer=answer,
                accepted=list(accepted))


SCENES = [
    dict(scene_no="JSC-2026-0001", audience="children", level="starter", title="森林野餐会",
         icon="🧺", description="帮小狐狸装好野餐篮，把想要的东西说出来。", words=[
             word("apple", "apple", "苹果", "I have an apple.", "我有一个苹果。", "你想要一个苹果，请说：我想要一个苹果。", "I want an apple.", "I'd like an apple."),
             word("water", "water", "水", "This is water.", "这是水。", "走累了，你需要水，请说：我需要水。", "I need water."),
             word("bread", "bread", "面包", "I like bread.", "我喜欢面包。", "分享食物时说：这里有一些面包。", "Here is some bread.", "Here's some bread."),
         ]),
    dict(scene_no="JSC-2026-0002", audience="children", level="stretch", title="自然观察站",
         icon="🌻", description="观察小花园，用完整句子记录你的发现。", words=[
             word("butterfly", "butterfly", "蝴蝶", "A butterfly is on the flower.", "一只蝴蝶在花上。", "你看到两只蝴蝶，请说：我能看到两只蝴蝶。", "I can see two butterflies."),
             word("carefully", "carefully", "小心地", "Walk carefully in the garden.", "在花园里小心走。", "提醒朋友仔细看，请说：请仔细看。", "Please look carefully."),
             word("grow", "grow", "生长", "Plants grow in sunlight.", "植物在阳光下生长。", "介绍花园，请说：花在这里生长。", "Flowers grow here."),
         ]),
    dict(scene_no="JSC-2026-0003", audience="campus", level="starter", title="图书馆的一天",
         icon="📚", description="借一本书，找一张桌子，开始你的校园日常。", words=[
             word("book", "book", "书", "This book is interesting.", "这本书很有趣。", "向同学借书，请说：我可以借这本书吗？", "Can I borrow this book?", "May I borrow this book?"),
             word("quiet", "quiet", "安静的", "The library is quiet.", "图书馆很安静。", "提醒同学，请说：请保持安静。", "Please be quiet."),
             word("desk", "desk", "书桌", "My desk is clean.", "我的书桌很干净。", "帮新同学找位置，请说：这张书桌是你的。", "This desk is yours."),
         ]),
    dict(scene_no="JSC-2026-0004", audience="campus", level="stretch", title="一起完成小项目",
         icon="💡", description="和队友分工、讨论，在合作中学会表达。", words=[
             word("suggest", "suggest", "建议", "I suggest reading first.", "我建议先阅读。", "小组需要休息，请说：我建议休息一下。", "I suggest taking a break."),
             word("prepare", "prepare", "准备", "We prepare for the test.", "我们为考试做准备。", "告诉队友，请说：我们需要准备报告。", "We need to prepare the report."),
             word("together", "together", "一起", "We study together.", "我们一起学习。", "邀请同学合作，请说：让我们一起工作吧。", "Let's work together.", "Let us work together."),
         ]),
    dict(scene_no="JSC-2026-0005", audience="adult", level="starter", title="街角咖啡馆",
         icon="☕", description="从看懂菜单，到自然地完成一次点单。", words=[
             word("coffee", "coffee", "咖啡", "I like coffee.", "我喜欢咖啡。", "轮到你点单，请说：一杯咖啡，谢谢。", "A coffee, please.", "One coffee, please."),
             word("small", "small", "小的", "This cup is small.", "这个杯子很小。", "店员询问杯型，请说：我想要一小杯。", "I'd like a small cup.", "I would like a small cup."),
             word("bill", "bill", "账单", "Here is the bill.", "这是账单。", "你准备结账，请说：可以给我账单吗？", "Can I have the bill?", "May I have the bill?"),
         ]),
    dict(scene_no="JSC-2026-0006", audience="adult", level="stretch", title="出差抵达新城市",
         icon="🧳", description="确认预订、安排日程，在旅途中从容沟通。", words=[
             word("reservation", "reservation", "预订", "I have a reservation.", "我有一个预订。", "入住酒店时说：我想确认我的预订。", "I'd like to confirm my reservation.", "I would like to confirm my reservation."),
             word("available", "available", "有空的", "The room is available.", "这个房间可用。", "约同事讨论，请说：你明天有空吗？", "Are you available tomorrow?"),
             word("schedule", "schedule", "日程", "My schedule is full.", "我的日程满了。", "行程有变，请说：我们需要更改日程。", "We need to change the schedule."),
         ]),
]
for scene in SCENES:
    scene["version"] = VERSION
    scene["audience_label"] = AUDIENCES[scene["audience"]]
    scene["level_label"] = LEVELS[scene["level"]]


def normalize(value: str) -> str:
    text = unicodedata.normalize("NFKC", value).casefold().replace("’", "'")
    return " ".join(re.sub(r"[^\w\s']", " ", text).split())


def tasks(snapshot: dict, mode: str) -> list[tuple[str, dict]]:
    phases = ["recall", "transfer"] if mode == "review" else list(PHASES)
    return [(phase, item) for phase in phases for item in snapshot["words"]]


def expected(phase: str, item: dict) -> str:
    return {"match": item["chinese"], "build": item["example"],
            "recall": item["english"], "transfer": item["transfer_answer"]}[phase]


def grade(phase: str, item: dict, answer: str) -> bool:
    accepted = [expected(phase, item)]
    if phase == "transfer":
        accepted += item["accepted"]
    return normalize(answer) in {normalize(value) for value in accepted}


def question(snapshot: dict, mode: str, index: int) -> dict | None:
    sequence = tasks(snapshot, mode)
    if index >= len(sequence):
        return None
    phase, item = sequence[index]
    prompt = {"match": f"为 {item['english']} 选择中文意思", "build": item["example_zh"],
              "recall": f"请写出“{item['chinese']}”的英文", "transfer": item["transfer_prompt"]}[phase]
    result = dict(index=index, phase=phase, phase_label=PHASES[phase], prompt=prompt,
                  word_key=item["key"] if phase in {"match", "build"} else None)
    if phase == "match":
        result["options"] = sorted(w["chinese"] for w in snapshot["words"])
    elif phase == "build":
        # Deterministically mixed; duplicate tokens remain separate indexed buttons.
        result["tokens"] = list(reversed(item["example"].split()))
    return result


def window(completed_at: datetime, at: datetime) -> str:
    elapsed = at - completed_at
    if elapsed < timedelta(hours=24):
        return "waiting"
    if elapsed > timedelta(hours=48):
        return "expired"
    return "due"


def ratio(numerator: int, denominator: int) -> float | None:
    return round(numerator / denominator * 100, 1) if denominator else None
