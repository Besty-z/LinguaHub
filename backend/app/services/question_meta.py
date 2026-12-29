"""题型/题材与参考译文的统一推导。

题库、种子数据与迁移共用同一套规则，保证新库与既有库的筛选项一致。
"""

from __future__ import annotations

from typing import Any

READING_LONG = "long_reading"
READING_MATCH = "paragraph_matching"
BANKED_CLOZE = "banked_cloze"
SHORT_DIALOGUE = "short_dialogue"
LONG_LECTURE = "long_lecture"
ARGUMENTATIVE = "argumentative"
EXPOSITORY = "expository"
APPLIED_WRITING = "applied_writing"
TRANSLATION = "translation"


def infer_question_type(
    skill_type: str,
    prompt: str,
    knowledge_tags: list[str] | None = None,
    segments: list[dict[str, Any]] | None = None,
) -> str | None:
    """按技能、标签与题干推导题型；口语等暂不设题型。"""

    tags = " ".join(knowledge_tags or [])
    text = (prompt or "").lower()
    if skill_type == "reading":
        return READING_MATCH if "段落匹配" in tags else READING_LONG
    if skill_type == "vocabulary":
        return BANKED_CLOZE
    if skill_type == "listening":
        if "讲座" in tags or len(segments or []) >= 8:
            return LONG_LECTURE
        return SHORT_DIALOGUE
    if skill_type == "writing":
        # 只有明确标为翻译的题干才算翻译题，避免把英文作文题误判成翻译
        if (
            "翻译" in tags
            or text.startswith("翻译")
            or "翻译成英文" in text
            or "translate the following" in text
        ):
            return TRANSLATION
        if "应用文" in tags:
            return APPLIED_WRITING
        if "议论文" in tags:
            return ARGUMENTATIVE
        if "说明文" in tags:
            return EXPOSITORY
        if any(word in text for word in ("letter", "email", "notice", "proposal")):
            return APPLIED_WRITING
        if any(
            word in text
            for word in (
                "discuss both views",
                "advantages and disadvantages",
                "do you agree",
                "to what extent",
                "your own opinion",
            )
        ):
            return ARGUMENTATIVE
        return EXPOSITORY
    return None


# 自编示例文章的参考译文，按题干索引（题干在本项目题库内唯一）
PASSAGE_TRANSLATIONS: dict[str, str] = {
    "What is the main finding of the study?": (
        "许多学生认为学习时间越长就学得越多。然而，关于注意力的研究表明，大脑需要短暂休息来巩固新信息。"
        "一项针对大学生的研究发现，按四十分钟专注学习、随后休息十分钟来安排学习的学生，一周后回忆出的细节"
        "比连续学习两小时的学生更多。研究者认为，注意力质量而非学习时长，才是高效学习的关键。"
    ),
    "What do the authors emphasize about green spaces?": (
        "城市绿地常因改善空气质量而受到称赞，但它们的社会价值也许同样重要。公园为邻里见面、儿童玩耍和"
        "老年居民锻炼提供了场所。一项覆盖三座城市的调查显示，住处距公园十分钟步行范围内的居民，与邻居的"
        "关系更紧密。作者提醒，仅仅增加绿地是不够的；空间必须安全、维护良好且容易到达。"
    ),
    "What is the passage mainly about?": (
        "睡眠对学生很重要。在睡眠中，大脑会整理白天学到的内容。每晚至少睡七个小时的学生，在上午的课堂上"
        "往往表现更好。研究人员还建议保持固定的就寝时间，因为频繁改变作息会让人更难集中注意力。午饭后小睡"
        "可能有帮助，但不应超过三十分钟。"
    ),
    "What is the visitor fee used for?": (
        "旅游业为许多海滨小镇带来收入，但也可能破坏环境。酒店产生的垃圾、交通噪音以及供水压力都是常见问题。"
        "一些小镇开始收取少量游客费，用于清理海滩和保护本地野生动物。支持者认为收费公平，因为游客制造了"
        "这些成本；反对者则担心这会让带孩子的家庭望而却步。"
    ),
    "What approach does the passage suggest?": (
        "远程办公一度被视为临时方案。如今，许多公司把它当作长期安排。员工表示通勤时间减少、对日程的掌控"
        "更强，而管理者则指出在培训新员工和维系团队精神方面的挑战。一种平衡的做法似乎能让双方都满意："
        "团队定期线下见面，其余时间在家办公。"
    ),
    "What do the examples in the passage show?": (
        "食物浪费不仅是道德问题，也是环境问题。食物被丢弃时，生产它所用的水、土地和能源也被浪费了。"
        "一些超市现在以更低的价格出售外观不寻常的蔬菜，还有几款应用把餐厅与傍晚购买剩餐的顾客连接起来。"
        "这些小小的改变减少了浪费，却没有要求消费者牺牲便利。"
    ),
    "What do teachers suggest?": (
        "在线学习让学生可以随时自由学习。然而，自由也需要自律。没有固定时间表时，有些学生会把任务拖到最后"
        "一天。老师建议设定每周目标、在学习时关闭手机通知，并加入一个在线见面学习小组。这些习惯能帮助学生"
        "跟上课程进度。"
    ),
    "Why do some universities give credit for volunteering?": (
        "志愿服务常被描述为帮助他人，但它也能帮助志愿者自己。在社区中心工作的学生表示，自己的沟通能力更强、"
        "也更自信。他们还学会在真实情境中策划活动、解决问题。正因如此，一些大学会为长期志愿服务给予学分，"
        "而为期一天的短期活动通常不计入。"
    ),
    "Why are specific campaigns more successful?": (
        "只有当材料被正确分类时，回收才最有效。一个脏容器就可能毁掉一整批纸张。因此，城市把回收预算的很大"
        "一部分用于公众教育。明确展示哪些物品该放进哪个桶的活动，比泛泛宣传“拯救地球”更成功，因为它们回答"
        "了人们真正关心的问题：这个东西该扔到哪里？"
    ),
    "What is the effect of timed tickets?": (
        "如今许多博物馆在特定日期免费开放。这虽然增加了参观人数，却也可能让体验变差，因为拥挤的展厅很难"
        "好好欣赏。一些博物馆的应对方式是引入分时票，让参观者选择一个一小时的时段。早期证据显示，即使总"
        "参观人数变化不大，参观者停留得更久、满意度也更高。"
    ),
    "段落匹配：哪一段说明了图书馆延长开放时间的原因？": (
        "[A] 大学图书馆为小组研讨室引入了预约系统。学生每天可在网上预约最多两小时。"
        "[B] 为保持阅读区安静，三楼现在设为静音区，禁止打电话。"
        "[C] 由于许多学生在深夜备考，图书馆在考试期间把开放时间延长至午夜。"
        "[D] 一楼的咖啡角现在以学生价提供饮品和简餐。"
    ),
    "段落匹配：哪一段提到了骑行的价格？": (
        "[A] 校园共享单车项目上个月启动，首批投入两百辆自行车。"
        "[B] 学生每次骑行付费一元，前十五分钟免费。"
        "[C] 自行车必须停放在划线区域内，否则用户会收到提醒。"
        "[D] 自项目启动以来，开车来校的学生减少了。"
    ),
    "Which paragraph mentions a disagreement?": (
        "[A] 这座城市在 2015 年开通了第一条受保护的自行车道。"
        "[B] 此后，骑车人数翻了一倍，事故数量下降。"
        "[C] 一些店主抱怨装卸货物的空间被压缩了。"
        "[D] 市政委员会现在计划把这条车道与火车站连接起来。"
    ),
}


def translation_for(prompt: str | None) -> str | None:
    """返回题干对应的参考译文；没有译文时返回 None。"""

    return PASSAGE_TRANSLATIONS.get(prompt or "")
