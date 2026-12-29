"""演示种子数据：全部为自编示例内容，资料仅登记来源与链接，不复制未授权原文。"""

from datetime import date, datetime, timedelta, timezone
from decimal import Decimal
from pathlib import Path

from sqlalchemy import delete, select
from sqlalchemy.orm import Session

from .audio import build_segments, ensure_audio
from .config import settings
from .constants import SCALE_BY_TRACK
from .models import (
    AssessmentBlueprint,
    ExerciseQuestion,
    ExternalExamResult,
    Learner,
    LearnerStudyDay,
    LearnerVocabulary,
    LearningPlan,
    ListeningMark,
    MistakeRecord,
    NumberSequence,
    PlanActivity,
    PracticeAttempt,
    Resource,
    SkillScore,
    TestAttempt,
    TestForm,
    TestFormQuestion,
    VocabularyEntry,
)
from .services.numbering import next_business_no
from .services.question_meta import infer_question_type, translation_for

DEMO_LEARNER_NO = "LRN-2026-0001"


RESOURCES = [
    {
        "title": "六级听力精听示例（自编）",
        "summary": "自编短对话与讲座片段，按句切分，供逐句精听功能演示；音频为合成提示音，非真实考试录音。",
        "source_name": "LinguaHub 自编示例库",
        "source_url": None,
        "exam_tracks": ["CET6"],
        "skill_types": ["listening"],
        "level_range": "大学英语六级",
        "format": "站内音频 + 原文",
        "access_method": "hosted",
        "permission_status": "verified",
        "permission_note": "内容由本项目自编，允许站内托管与演示；不含真题音频或原文。",
    },
    {
        "title": "六级阅读与词汇练习示例（自编）",
        "summary": "自编短篇阅读与词汇辨析题，覆盖主旨、细节与词义判断。",
        "source_name": "LinguaHub 自编示例库",
        "source_url": None,
        "exam_tracks": ["CET6"],
        "skill_types": ["reading", "vocabulary"],
        "level_range": "大学英语六级",
        "format": "站内题目",
        "access_method": "hosted",
        "permission_status": "verified",
        "permission_note": "自编内容，允许站内托管。",
    },
    {
        "title": "六级写作与口语练习示例（自编）",
        "summary": "自编写作题目与口语话题，附作答要点；不提供自动评分。",
        "source_name": "LinguaHub 自编示例库",
        "source_url": None,
        "exam_tracks": ["CET6"],
        "skill_types": ["writing", "speaking"],
        "level_range": "大学英语六级",
        "format": "站内题目",
        "access_method": "hosted",
        "permission_status": "verified",
        "permission_note": "自编内容，允许站内托管。",
    },
    {
        "title": "四级听力精听示例（自编）",
        "summary": "自编校园场景短对话，句段可逐句回放；音频为合成提示音。",
        "source_name": "LinguaHub 自编示例库",
        "source_url": None,
        "exam_tracks": ["CET4"],
        "skill_types": ["listening"],
        "level_range": "大学英语四级",
        "format": "站内音频 + 原文",
        "access_method": "hosted",
        "permission_status": "verified",
        "permission_note": "自编内容，允许站内托管。",
    },
    {
        "title": "四级阅读与词汇练习示例（自编）",
        "summary": "自编四级难度阅读与词汇题，用于练习判分与错题复习演示。",
        "source_name": "LinguaHub 自编示例库",
        "source_url": None,
        "exam_tracks": ["CET4"],
        "skill_types": ["reading", "vocabulary"],
        "level_range": "大学英语四级",
        "format": "站内题目",
        "access_method": "hosted",
        "permission_status": "verified",
        "permission_note": "自编内容，允许站内托管。",
    },
    {
        "title": "四级写作与口语练习示例（自编）",
        "summary": "自编四级写作与口语话题，提交后进入待评分状态。",
        "source_name": "LinguaHub 自编示例库",
        "source_url": None,
        "exam_tracks": ["CET4"],
        "skill_types": ["writing", "speaking"],
        "level_range": "大学英语四级",
        "format": "站内题目",
        "access_method": "hosted",
        "permission_status": "verified",
        "permission_note": "自编内容，允许站内托管。",
    },
    {
        "title": "雅思听力与口语示例（自编）",
        "summary": "自编雅思场景对话与口语话题，句段可逐句回放。",
        "source_name": "LinguaHub 自编示例库",
        "source_url": None,
        "exam_tracks": ["IELTS"],
        "skill_types": ["listening", "speaking"],
        "level_range": "雅思 5.5–7.0",
        "format": "站内音频 + 话题",
        "access_method": "hosted",
        "permission_status": "verified",
        "permission_note": "自编内容，允许站内托管。",
    },
    {
        "title": "雅思阅读与写作示例（自编）",
        "summary": "自编雅思阅读短文与写作题目，用于练习与前后测演示。",
        "source_name": "LinguaHub 自编示例库",
        "source_url": None,
        "exam_tracks": ["IELTS"],
        "skill_types": ["reading", "writing"],
        "level_range": "雅思 5.5–7.0",
        "format": "站内题目",
        "access_method": "hosted",
        "permission_status": "verified",
        "permission_note": "自编内容，允许站内托管。",
    },
    {
        "title": "全国大学英语四、六级考试网",
        "summary": "四六级考试官方信息与报名入口；本站只登记链接，不复制试题与原文。",
        "source_name": "中国教育考试网",
        "source_url": "https://cet.neea.edu.cn/",
        "exam_tracks": ["CET4", "CET6"],
        "skill_types": ["listening", "reading", "writing"],
        "level_range": "四六级",
        "format": "外部链接",
        "access_method": "link",
        "permission_status": "verified",
        "permission_note": "仅索引官方站点链接，使用条件以原站点为准。",
    },
    {
        "title": "BBC Learning English",
        "summary": "免费英语学习音频、视频与文本课程，可作听力与口语补充材料。",
        "source_name": "BBC Learning English",
        "source_url": "https://www.bbc.co.uk/learningenglish/",
        "exam_tracks": ["CET4", "CET6", "IELTS"],
        "skill_types": ["listening", "speaking", "vocabulary"],
        "level_range": "初级–高级",
        "format": "外部链接",
        "access_method": "link",
        "permission_status": "verified",
        "permission_note": "仅链接到官方站点，内容版权归原站点，本站不复制。",
    },
    {
        "title": "British Council · IELTS",
        "summary": "雅思官方备考资源、题型说明与练习建议。",
        "source_name": "British Council",
        "source_url": "https://takeielts.britishcouncil.org/",
        "exam_tracks": ["IELTS"],
        "skill_types": ["listening", "reading", "writing", "speaking"],
        "level_range": "雅思全阶段",
        "format": "外部链接",
        "access_method": "link",
        "permission_status": "verified",
        "permission_note": "仅索引官方站点链接，不复制题库或音频。",
    },
    {
        "title": "不背单词",
        "summary": "词汇记忆工具，可作为生词复习的补充来源。",
        "source_name": "不背单词官网",
        "source_url": "https://www.bubeidanci.com/",
        "exam_tracks": ["CET4", "CET6", "IELTS"],
        "skill_types": ["vocabulary"],
        "level_range": "四六级 / 雅思",
        "format": "外部链接",
        "access_method": "link",
        "permission_status": "verified",
        "permission_note": "仅链接到官方站点，词库版权归原方，本站不抓取内容。",
    },
    {
        "title": "星火英语",
        "summary": "四六级真题与专项训练出版方，可作纸质或官方渠道练习来源。",
        "source_name": "星火英语官网",
        "source_url": "https://www.sparke.cn/",
        "exam_tracks": ["CET4", "CET6"],
        "skill_types": ["reading", "writing", "vocabulary"],
        "level_range": "四六级",
        "format": "外部链接",
        "access_method": "link",
        "permission_status": "verified",
        "permission_note": "仅登记官方渠道，本站不复制真题内容。",
    },
]

# (单词, 音标, 词性, 释义, 例句, 适用考试, 词频)
VOCABULARY = [
    ("abandon", "/əˈbændən/", "v.", ["放弃；抛弃"], ["They had to abandon the plan because of the storm."], "CET4,CET6", "high"),
    ("benefit", "/ˈbenɪfɪt/", "n./v.", ["益处；受益"], ["Regular reading brings long-term benefits."], "CET4,CET6,IELTS", "high"),
    ("challenge", "/ˈtʃælɪndʒ/", "n./v.", ["挑战；质疑"], ["Learning to write under time pressure is a real challenge."], "CET4,IELTS", "high"),
    ("environment", "/ɪnˈvaɪrənmənt/", "n.", ["环境"], ["Protecting the environment requires shared effort."], "CET4,IELTS", "high"),
    ("improve", "/ɪmˈpruːv/", "v.", ["改善，提高"], ["Daily practice will improve your listening accuracy."], "CET4,CET6", "high"),
    ("knowledge", "/ˈnɒlɪdʒ/", "n.", ["知识"], ["Reading widely builds background knowledge."], "CET4", "high"),
    ("opportunity", "/ˌɒpəˈtjuːnəti/", "n.", ["机会"], ["The exchange programme offers a rare opportunity."], "CET4,IELTS", "high"),
    ("require", "/rɪˈkwaɪə/", "v.", ["需要；要求"], ["The task requires careful planning."], "CET4,CET6", "high"),
    ("solution", "/səˈluːʃn/", "n.", ["解决办法"], ["We need a practical solution to the traffic problem."], "CET4", "high"),
    ("participate", "/pɑːˈtɪsɪpeɪt/", "v.", ["参与"], ["All students are encouraged to participate in the debate."], "CET4", "medium"),
    ("efficient", "/ɪˈfɪʃnt/", "adj.", ["高效的"], ["A clear schedule makes revision more efficient."], "CET4,CET6", "medium"),
    ("purchase", "/ˈpɜːtʃəs/", "v./n.", ["购买"], ["She decided to purchase the digital edition."], "CET4", "medium"),
    ("schedule", "/ˈʃedjuːl/", "n./v.", ["日程；安排"], ["Keep a weekly schedule for vocabulary review."], "CET4", "medium"),
    ("dramatic", "/drəˈmætɪk/", "adj.", ["急剧的；戏剧性的"], ["There was a dramatic drop in paper sales."], "CET4,IELTS", "medium"),
    ("compensate", "/ˈkɒmpenseɪt/", "v.", ["补偿，弥补"], ["Extra practice can compensate for a late start."], "CET4", "low"),
    ("accommodate", "/əˈkɒmədeɪt/", "v.", ["容纳；适应"], ["The library can accommodate 300 readers."], "CET4", "low"),
    ("mitigate", "/ˈmɪtɪɡeɪt/", "v.", ["减轻，缓解（不良影响）"], ["The new policy aims to mitigate the impact of rising costs."], "CET6,IELTS", "medium"),
    ("coherent", "/kəʊˈhɪərənt/", "adj.", ["连贯的，条理清楚的"], ["She gave a coherent explanation of the research design."], "CET6,IELTS", "medium"),
    ("inevitable", "/ɪnˈevɪtəbl/", "adj.", ["不可避免的"], ["Some delay is inevitable when a project is this complex."], "CET6", "high"),
    ("substantial", "/səbˈstænʃl/", "adj.", ["大量的；实质性的"], ["The team received substantial support from the university."], "CET6,IELTS", "medium"),
    ("deteriorate", "/dɪˈtɪəriəreɪt/", "v.", ["恶化，变坏"], ["Air quality can deteriorate quickly in winter."], "CET6,IELTS", "low"),
    ("ambiguous", "/æmˈbɪɡjuəs/", "adj.", ["模棱两可的，含糊的"], ["The instructions were ambiguous, so students asked for clarification."], "CET6", "medium"),
    ("sustainable", "/səˈsteɪnəbl/", "adj.", ["可持续的"], ["The city is investing in sustainable transport."], "CET6,IELTS", "high"),
    ("reluctant", "/rɪˈlʌktənt/", "adj.", ["不情愿的，勉强的"], ["He was reluctant to speak in front of the class."], "CET6", "medium"),
    ("fluctuate", "/ˈflʌktʃueɪt/", "v.", ["波动，起伏"], ["Prices fluctuate with demand during the holiday season."], "CET6", "medium"),
    ("allocate", "/ˈæləkeɪt/", "v.", ["分配，拨给"], ["The school will allocate more time to listening practice."], "CET6,IELTS", "medium"),
    ("comprehensive", "/ˌkɒmprɪˈhensɪv/", "adj.", ["全面的"], ["The report gives a comprehensive review of the data."], "CET6", "high"),
    ("undermine", "/ˌʌndəˈmaɪn/", "v.", ["削弱，损害"], ["Constant noise can undermine concentration."], "CET6", "high"),
    ("integrate", "/ˈɪntɪɡreɪt/", "v.", ["整合，融入"], ["Good notes integrate ideas from several sources."], "CET6", "high"),
    ("perspective", "/pəˈspektɪv/", "n.", ["视角，观点"], ["The article offers a fresh perspective on urban life."], "CET6,IELTS", "high"),
    ("controversy", "/ˈkɒntrəvɜːsi/", "n.", ["争议"], ["The new policy sparked controversy among parents."], "CET6", "medium"),
    ("diminish", "/dɪˈmɪnɪʃ/", "v.", ["减少，减弱"], ["Interest in the topic did not diminish over time."], "CET6", "medium"),
    ("ubiquitous", "/juːˈbɪkwɪtəs/", "adj.", ["无处不在的"], ["Smartphones are ubiquitous in modern classrooms."], "CET6,IELTS", "low"),
    ("pragmatic", "/præɡˈmætɪk/", "adj.", ["务实的"], ["She took a pragmatic approach to the problem."], "CET6,IELTS", "low"),
    ("reconcile", "/ˈrekənsaɪl/", "v.", ["调和；使和解"], ["It is hard to reconcile work and study."], "CET6,IELTS", "low"),
    ("inherent", "/ɪnˈhɪərənt/", "adj.", ["固有的，内在的"], ["Every method has its inherent limitations."], "CET6,IELTS", "low"),
    ("significant", "/sɪɡˈnɪfɪkənt/", "adj.", ["显著的；重要的"], ["There was a significant rise in online learning."], "CET6,IELTS", "high"),
    ("trend", "/trend/", "n.", ["趋势"], ["The chart shows an upward trend in spending."], "CET6,IELTS", "high"),
    ("impact", "/ˈɪmpækt/", "n./v.", ["影响；冲击"], ["Social media has a strong impact on teenagers."], "CET6,IELTS", "high"),
    ("consume", "/kənˈsjuːm/", "v.", ["消耗；消费"], ["Older appliances consume more electricity."], "CET6,IELTS", "high"),
    ("approach", "/əˈprəʊtʃ/", "n./v.", ["方法；接近"], ["This approach works well for exam writing."], "CET4,CET6,IELTS", "high"),
]


def _reset(db: Session) -> None:
    for model in (
        ListeningMark,
        SkillScore,
        TestAttempt,
        TestFormQuestion,
        TestForm,
        AssessmentBlueprint,
        LearnerVocabulary,
        VocabularyEntry,
        MistakeRecord,
        PracticeAttempt,
        ExerciseQuestion,
        PlanActivity,
        LearningPlan,
        ExternalExamResult,
        Resource,
        LearnerStudyDay,
        Learner,
        NumberSequence,
    ):
        db.execute(delete(model))
    db.commit()


def _add_resource(db: Session, data: dict) -> Resource:
    resource = Resource(resource_no=next_business_no(db, "RES"), **data)
    db.add(resource)
    db.flush()
    return resource


def _add_question(
    db: Session,
    media_dir: Path,
    *,
    track: str,
    skill: str,
    resource: Resource,
    prompt: str,
    options: list[tuple[str, str]] | None = None,
    answer: str | None = None,
    explanation: str | None = None,
    passage: str | None = None,
    sentences: list[str] | None = None,
    guiding: list[str] | None = None,
    tags: list[str] | None = None,
    score: str = "10",
) -> ExerciseQuestion:
    number = next_business_no(db, "QST")
    segments = build_segments(sentences) if sentences else []
    audio_url = ensure_audio(media_dir, number, segments) if segments else None
    content_type = "listening" if sentences else ("subjective" if answer is None else "objective")
    question = ExerciseQuestion(
        question_no=number,
        resource_id=resource.id,
        exam_track=track,
        skill_type=skill,
        knowledge_tags=tags or [],
        question_type=infer_question_type(skill, prompt, tags or [], segments),
        translation=translation_for(prompt),
        content_type=content_type,
        prompt=prompt,
        passage=passage,
        options=[{"key": key, "text": text} for key, text in (options or [])],
        answer_key=answer,
        explanation=explanation,
        score_value=Decimal(score),
        audio_url=audio_url,
        segments=segments,
        guiding_points=guiding or [],
    )
    db.add(question)
    db.flush()
    return question


def _apply_question_metadata(db: Session) -> None:
    """为题目补齐题型/译文，并按技能与考试方向轮流标注难度。

    题库为自编小型演示数据，按固定顺序轮换可保证低/中/高三个筛选项都有题可练。
    """

    questions = list(
        db.execute(
            select(ExerciseQuestion).order_by(
                ExerciseQuestion.skill_type,
                ExerciseQuestion.exam_track,
                ExerciseQuestion.question_no,
            )
        ).scalars()
    )
    cycle = ("easy", "medium", "hard")
    counters: dict[tuple[str, str], int] = {}
    for question in questions:
        question.question_type = infer_question_type(
            question.skill_type,
            question.prompt,
            question.knowledge_tags,
            question.segments,
        )
        question.translation = translation_for(question.prompt)
        key = (question.skill_type, question.exam_track)
        question.difficulty = cycle[counters.get(key, 0) % len(cycle)]
        counters[key] = counters.get(key, 0) + 1


def _seed_plan(db: Session, learner: Learner) -> None:
    plan = LearningPlan(
        plan_no=next_business_no(db, "PLN"),
        learner_id=learner.id,
        exam_track="CET6",
        start_level="四级 450 分左右",
        target_score=Decimal("500"),
        scale_id=SCALE_BY_TRACK["CET6"],
        start_date=date(2026, 11, 20),
        end_date=date(2026, 12, 20),
        status="active",
    )
    db.add(plan)
    db.flush()
    activities = [
        ("六级听力逐句精听（第 1 周）", "listening", 0, "in_progress"),
        ("阅读长难句与主旨题训练", "reading", 1, "pending"),
        ("生词复习与错题回顾", "vocabulary", 2, "pending"),
    ]
    for index, (title, skill, offset, status) in enumerate(activities):
        db.add(
            PlanActivity(
                activity_no=next_business_no(db, "ACT"),
                plan_id=plan.id,
                title=title,
                skill_type=skill,
                scheduled_date=date(2026, 11, 20) + timedelta(days=offset),
                status=status,
                sort_order=index,
            )
        )
    db.flush()


def _seed_questions(db: Session, media_dir: Path, resources: dict[str, Resource]) -> dict:
    r6l = resources["cet6_listening"]
    r6r = resources["cet6_reading"]
    r6w = resources["cet6_writing"]
    r4l = resources["cet4_listening"]
    r4r = resources["cet4_reading"]
    r4w = resources["cet4_writing"]
    ril = resources["ielts_listening"]
    riw = resources["ielts_reading"]

    pool: dict[str, dict[str, ExerciseQuestion]] = {"CET6": {}, "CET4": {}, "IELTS": {}}

    # —— 练习题库 ——
    _add_question(
        db,
        media_dir,
        track="CET6",
        skill="listening",
        resource=r6l,
        prompt="听录音，回答问题：女士今晚打算做什么？",
        options=[
            ("A", "复习整个单元"),
            ("B", "参加学习小组"),
            ("C", "读完两章阅读"),
            ("D", "周四晚上见 Mark"),
        ],
        answer="A",
        explanation="女士说今晚要复习整个单元，因此不能参加学习小组。",
        sentences=[
            "Hi, Mark. Have you finished the reading assignment for tomorrow?",
            "Not yet. I still have two chapters to go.",
            "I plan to review the whole unit tonight, so I can't join the study group.",
            "That's fine. We will meet again on Thursday evening.",
            "Good. Please send me the notes if I miss anything important.",
        ],
        tags=["校园对话", "细节理解"],
    )
    _add_question(
        db,
        media_dir,
        track="CET6",
        skill="listening",
        resource=r6l,
        prompt="听录音，回答问题：这段讲座的主要内容是什么？",
        options=[
            ("A", "如何熬夜学习"),
            ("B", "睡眠为什么有助于记忆"),
            ("C", "如何制定学习计划"),
            ("D", "记忆储存在大脑的哪个位置"),
        ],
        answer="B",
        explanation="讲座围绕深度睡眠帮助大脑重放并巩固白天所学展开。",
        sentences=[
            "Today we will look at how sleep affects memory.",
            "During deep sleep, the brain replays what we learned during the day.",
            "This replay helps move information into long-term storage.",
            "Students who sleep well often remember more than those who stay up late.",
            "So a regular sleep schedule is part of effective study planning.",
        ],
        tags=["讲座", "主旨"],
    )
    _add_question(
        db,
        media_dir,
        track="CET4",
        skill="listening",
        resource=r4l,
        prompt="听录音，回答问题：图书馆周末几点关门？",
        options=[("A", "晚上 8 点"), ("B", "晚上 9 点"), ("C", "晚上 10 点"), ("D", "晚上 11 点")],
        answer="B",
        explanation="对话中明确说明周末晚上 9 点关门，比工作日推迟一小时。",
        sentences=[
            "Excuse me, when does the library close on weekends?",
            "It closes at nine in the evening, one hour later than on weekdays.",
            "Great, I need a quiet place to prepare for my exam.",
            "The reading room on the third floor is usually the quietest.",
        ],
        tags=["校园场景"],
    )
    _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="listening",
        resource=ril,
        prompt="Listen and answer: How much is student membership per term?",
        options=[("A", "13 pounds"), ("B", "30 pounds"), ("C", "40 pounds"), ("D", "50 pounds")],
        answer="B",
        explanation="工作人员说明学生每学期会员费为 30 英镑，并包含游泳池。",
        sentences=[
            "Good morning. I'd like to join the campus fitness centre.",
            "Sure. Membership costs thirty pounds per term for students.",
            "Does that include the swimming pool?",
            "Yes, and you can also book one training session each week.",
        ],
        tags=["IELTS listening", "detail"],
    )

    _add_question(
        db,
        media_dir,
        track="CET6",
        skill="reading",
        resource=r6r,
        prompt="What is the main finding of the study?",
        passage=(
            "Many students believe that studying longer always means learning more. However, research on "
            "attention suggests that the brain needs short breaks to consolidate new information. A study of "
            "university students found that those who studied in focused blocks of forty minutes, followed by "
            "a ten-minute break, recalled more details a week later than students who studied continuously for "
            "two hours. The researchers argue that the quality of attention, not the number of hours, is the key "
            "to efficient learning."
        ),
        options=[
            ("A", "Longer study hours always improve memory."),
            ("B", "Short breaks help students remember more."),
            ("C", "Students should avoid studying at night."),
            ("D", "Two-hour sessions are the most efficient."),
        ],
        answer="B",
        explanation="研究发现，40 分钟专注学习加 10 分钟休息的学生一周后记住的细节更多。",
        tags=["主旨题", "学习效率"],
    )
    _add_question(
        db,
        media_dir,
        track="CET6",
        skill="reading",
        resource=r6r,
        prompt="What do the authors emphasize about green spaces?",
        passage=(
            "Urban green spaces are often praised for improving air quality, but their social value may be just "
            "as important. Parks provide places where neighbours meet, children play, and older residents "
            "exercise. In a survey of three cities, residents who lived within a ten-minute walk of a park "
            "reported stronger ties with their neighbours. The authors caution that simply adding green space is "
            "not enough; the space must be safe, well maintained, and easy to reach."
        ),
        options=[
            ("A", "They mainly reduce air pollution."),
            ("B", "Their social benefits depend on safety and access."),
            ("C", "They should be built far from residential areas."),
            ("D", "Children use them more than older people."),
        ],
        answer="B",
        explanation="作者强调绿地必须安全、维护良好且易于到达，社交价值才能实现。",
        tags=["推断题", "城市生活"],
    )
    _add_question(
        db,
        media_dir,
        track="CET6",
        skill="reading",
        resource=r6r,
        prompt="段落匹配：哪一段说明了图书馆延长开放时间的原因？",
        passage=(
            "[A] The university library has introduced a booking system for group study rooms. Students can "
            "reserve a room online for up to two hours a day.\n"
            "[B] To keep the reading areas quiet, the third floor is now a silent zone where phone calls are "
            "not allowed.\n"
            "[C] Because many students prepare for exams late at night, the library has extended its opening "
            "hours to midnight during the exam period.\n"
            "[D] A small café on the ground floor now offers drinks and light meals at student prices."
        ),
        options=[("A", "段落 A"), ("B", "段落 B"), ("C", "段落 C"), ("D", "段落 D")],
        answer="C",
        explanation="段落 C 说明“因为很多学生深夜备考”，所以考试期间开放到午夜。",
        tags=["段落匹配", "信息定位"],
    )
    _add_question(
        db,
        media_dir,
        track="CET4",
        skill="reading",
        resource=r4r,
        prompt="What is the passage mainly about?",
        passage=(
            "Sleep is important for students. During sleep, the brain organizes what we have learned during "
            "the day. Students who sleep for at least seven hours often perform better in morning classes. "
            "Researchers also suggest keeping a regular bedtime, because changing sleep schedules can make it "
            "harder to concentrate. A short nap after lunch may help, but it should not last more than thirty "
            "minutes."
        ),
        options=[
            ("A", "How to take a nap."),
            ("B", "Why sleep matters for students."),
            ("C", "Morning classes are difficult."),
            ("D", "How to organize a bedroom."),
        ],
        answer="B",
        explanation="全文围绕睡眠对学生学习的重要性展开，包括睡眠时长、作息与午休建议。",
        tags=["主旨题"],
    )
    _add_question(
        db,
        media_dir,
        track="CET4",
        skill="reading",
        resource=r4r,
        prompt="段落匹配：哪一段提到了骑行的价格？",
        passage=(
            "[A] The campus bike-sharing programme started last month with two hundred bicycles.\n"
            "[B] Students pay one yuan per ride, and the first fifteen minutes are free.\n"
            "[C] Bicycles must be parked in marked areas, or users will receive a warning.\n"
            "[D] Since the programme began, fewer students have driven to campus."
        ),
        options=[("A", "段落 A"), ("B", "段落 B"), ("C", "段落 C"), ("D", "段落 D")],
        answer="B",
        explanation="段落 B 明确写出每次一元、前十五分钟免费。",
        tags=["段落匹配", "细节定位"],
    )
    _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="reading",
        resource=riw,
        prompt="What is the visitor fee used for?",
        passage=(
            "Tourism brings income to many coastal towns, but it can also damage the environment. Waste from "
            "hotels, noise from traffic, and pressure on water supplies are common problems. Some towns have "
            "introduced a small visitor fee, which is used to clean beaches and protect local wildlife. "
            "Supporters say the fee is fair because visitors create the costs; critics worry that it may "
            "discourage families with children."
        ),
        options=[
            ("A", "Building new hotels."),
            ("B", "Cleaning beaches and protecting wildlife."),
            ("C", "Reducing traffic noise."),
            ("D", "Supporting families with children."),
        ],
        answer="B",
        explanation="文中说明游客费用于清理海滩和保护本地野生动物。",
        tags=["IELTS reading", "detail"],
    )
    _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="reading",
        resource=riw,
        prompt="Which paragraph mentions a disagreement?",
        passage=(
            "[A] The city opened its first protected cycle lane in 2015.\n"
            "[B] Since then, the number of cyclists has doubled, and accidents have fallen.\n"
            "[C] Some shop owners complained that loading space was reduced.\n"
            "[D] The council now plans to connect the lane with the railway station."
        ),
        options=[("A", "Paragraph A"), ("B", "Paragraph B"), ("C", "Paragraph C"), ("D", "Paragraph D")],
        answer="C",
        explanation="Paragraph C mentions shop owners' complaints, which is the disagreement.",
        tags=["段落匹配", "IELTS reading"],
    )

    _add_question(
        db,
        media_dir,
        track="CET6",
        skill="vocabulary",
        resource=r6r,
        prompt="选择最合适的词：The company took steps to ______ the risk of data loss.",
        options=[("A", "mitigate"), ("B", "celebrate"), ("C", "decorate"), ("D", "hesitate")],
        answer="A",
        explanation="mitigate 表示减轻、缓解风险；其余选项语义不符。",
        tags=["词义辨析"],
    )
    _add_question(
        db,
        media_dir,
        track="CET6",
        skill="vocabulary",
        resource=r6r,
        prompt="选择最合适的词：Her explanation was so ______ that everyone understood it immediately.",
        options=[("A", "ambiguous"), ("B", "coherent"), ("C", "reluctant"), ("D", "temporary")],
        answer="B",
        explanation="coherent 表示连贯清楚，与“大家立刻理解”一致。",
        tags=["词义辨析"],
    )

    _add_question(
        db,
        media_dir,
        track="CET6",
        skill="writing",
        resource=r6w,
        prompt="Write an essay on the importance of sleep for effective study. You should write at least 150 words.",
        guiding=[
            "明确观点：睡眠与学习效率的关系",
            "给出两个理由并配例证",
            "结尾提出可执行的作息建议",
        ],
        tags=["议论文"],
    )
    _add_question(
        db,
        media_dir,
        track="CET6",
        skill="writing",
        resource=r6w,
        prompt=(
            "Write a notice for the English Club's reading week. Include the time, place and main "
            "activities. (about 120 words)"
        ),
        guiding=["标题与目的清楚", "写明时间、地点与活动安排", "留下报名方式"],
        tags=["应用文"],
    )
    _add_question(
        db,
        media_dir,
        track="CET4",
        skill="writing",
        resource=r4w,
        prompt="Write a short essay on the benefits of reading before bed. You should write at least 120 words.",
        guiding=["说明阅读与睡前放松的关系", "举例支撑观点", "给出简短结论"],
        tags=["说明文"],
    )
    _add_question(
        db,
        media_dir,
        track="CET4",
        skill="writing",
        resource=r4w,
        prompt=(
            "Write an email to invite a friend to a campus lecture on study skills. (about 100 words)"
        ),
        guiding=["问候并说明写信目的", "交代讲座时间、地点与主题", "表达期待回复"],
        tags=["应用文"],
    )
    _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="writing",
        resource=riw,
        prompt=(
            "Some people think university education should be free for all students. To what extent do you "
            "agree or disagree? Write at least 250 words."
        ),
        guiding=["表明立场并给出两点理由", "讨论可能的反方观点", "给出结论"],
        tags=["IELTS Task 2"],
    )
    _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="writing",
        resource=riw,
        prompt=(
            "Write a letter to your landlord explaining a problem with the heating in your flat and "
            "asking for repairs. (at least 150 words)"
        ),
        guiding=["说明问题出现的时间与影响", "提出希望的解决方式", "语气礼貌、结构清晰"],
        tags=["应用文", "IELTS Task 1"],
    )
    # —— 写译练习：汉译英翻译题 ——
    _add_question(
        db,
        media_dir,
        track="CET4",
        skill="writing",
        resource=r4w,
        prompt="把下面这句话翻译成英文：随着手机支付的普及，越来越多的人出门不再携带现金。（约 30 词）",
        guiding=[
            "先定主句：手机支付普及、携带现金的人减少",
            "可用 with the popularity of... 或 more and more people... 组织结构",
            "检查时态与主谓一致，全句用现在时",
        ],
        tags=["翻译"],
    )
    _add_question(
        db,
        media_dir,
        track="CET4",
        skill="writing",
        resource=r4w,
        prompt="把下面这句话翻译成英文：学校图书馆将在考试周延长开放时间，方便学生复习。（约 30 词）",
        guiding=[
            "明确主语是图书馆，谓语用将来时",
            "后半句表目的，可用 so that 或 to make it easier for students to...",
            "不要漏译“考试周”这一时间状语",
        ],
        tags=["翻译"],
    )
    _add_question(
        db,
        media_dir,
        track="CET6",
        skill="writing",
        resource=r6w,
        prompt="把下面这句话翻译成英文：尽管远程办公提高了工作效率，但它也削弱了团队成员之间的日常交流。（约 35 词）",
        guiding=[
            "用 Although / While 引导让步状语从句，主句写负面影响",
            "“提高效率”“削弱交流”宜用名词化结构，如 improve efficiency / weaken communication",
            "注意转折处不重复使用 but",
        ],
        tags=["翻译"],
    )
    _add_question(
        db,
        media_dir,
        track="CET6",
        skill="writing",
        resource=r6w,
        prompt="把下面这句话翻译成英文：只有把学到的知识用于实践，我们才能真正理解它的价值。（约 35 词）",
        guiding=[
            "“只有……才……”用 Only by doing... can we... 的倒装结构",
            "“学到的知识”可译为 the knowledge we have learned 或 what we have learned",
            "检查倒装后助动词与主语的位置",
        ],
        tags=["翻译"],
    )
    _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="writing",
        resource=riw,
        prompt="把下面这句话翻译成英文：越来越多的人意识到，城市绿地对身心健康的重要性远远超出人们的想象。（约 40 词）",
        guiding=[
            "主句用 More and more people are aware that... 结构",
            "“远远超出想象”可用 go far beyond what people expect",
            "并列的两个名词（身体健康与心理健康）不要漏译",
        ],
        tags=["翻译"],
    )
    _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="writing",
        resource=riw,
        prompt="把下面这句话翻译成英文：与其抱怨交通拥堵，不如支持政府发展公共交通系统。（约 40 词）",
        guiding=[
            "用 Rather than... 或 Instead of complaining..., we should... 表达“与其……不如……”",
            "“发展公共交通系统”可用 develop the public transport system",
            "保证比较对象一致：抱怨与支持并列",
        ],
        tags=["翻译"],
    )

    _add_question(
        db,
        media_dir,
        track="CET6",
        skill="speaking",
        resource=r6w,
        prompt="Describe a study habit that helps you concentrate.",
        guiding=["习惯是什么、如何执行", "坚持后的变化", "流利度与衔接"],
        tags=["口语描述"],
    )
    _add_question(
        db,
        media_dir,
        track="CET4",
        skill="speaking",
        resource=r4w,
        prompt="Introduce your favourite way to learn new words.",
        guiding=["方法说明", "使用场景", "效果举例"],
        tags=["口语描述"],
    )
    _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="speaking",
        resource=ril,
        prompt="Describe a skill you would like to learn. (1–2 minutes)",
        guiding=["技能是什么", "为什么想学", "打算如何学习"],
        tags=["IELTS Speaking Part 2"],
    )

    # —— 测评题库（A 卷 / B 卷） ——
    pool["CET6"]["pre_listening"] = _add_question(
        db,
        media_dir,
        track="CET6",
        skill="listening",
        resource=r6l,
        prompt="听录音，回答问题：教授建议先做什么？",
        options=[("A", "收集新的数据"), ("B", "先写清楚提纲"), ("C", "预订教室"), ("D", "用幻灯片排练")],
        answer="B",
        explanation="教授明确建议先从清晰的提纲开始。",
        sentences=[
            "Professor Lee, I'm worried about my presentation next Monday.",
            "You still have five days, so start with a clear outline.",
            "Should I include the survey data we collected last month?",
            "Yes, but keep the slides simple and explain only the key findings.",
        ],
        tags=["A 卷听力"],
        score="30",
    )
    pool["CET6"]["post_listening"] = _add_question(
        db,
        media_dir,
        track="CET6",
        skill="listening",
        resource=r6l,
        prompt="听录音，回答问题：男士建议女士怎么做？",
        options=[
            ("A", "退掉一门课"),
            ("B", "只在周末打工"),
            ("C", "留出两个晚上复习"),
            ("D", "找一份早班工作"),
        ],
        answer="C",
        explanation="男士建议保留两个晚上的复习时间，其余晚上可以兼职。",
        sentences=[
            "I'm thinking about taking a part-time job this term.",
            "That depends on how many courses you are taking.",
            "I have four courses, and most of them meet in the morning.",
            "Then an evening job might work, as long as you keep two evenings free for review.",
        ],
        tags=["B 卷听力"],
        score="30",
    )

    pool["CET6"]["pre_reading"] = _add_question(
        db,
        media_dir,
        track="CET6",
        skill="reading",
        resource=r6r,
        prompt="What approach does the passage suggest?",
        passage=(
            "Remote work was once seen as a temporary solution. Today, many companies treat it as a long-term "
            "arrangement. Employees report fewer commuting hours and more control over their schedules, while "
            "managers point to challenges in training new staff and maintaining team spirit. A balanced "
            "approach, in which teams meet regularly in person but work from home on other days, appears to "
            "satisfy both sides."
        ),
        options=[
            ("A", "Full-time remote work."),
            ("B", "A mix of remote work and regular in-person meetings."),
            ("C", "Returning to offices completely."),
            ("D", "Ending team training."),
        ],
        answer="B",
        explanation="文章建议团队定期线下见面、其余时间远程办公的混合方式。",
        tags=["A 卷阅读"],
        score="30",
    )
    pool["CET6"]["post_reading"] = _add_question(
        db,
        media_dir,
        track="CET6",
        skill="reading",
        resource=r6r,
        prompt="What do the examples in the passage show?",
        passage=(
            "Food waste is not only a moral issue but also an environmental one. When food is thrown away, the "
            "water, land, and energy used to produce it are wasted as well. Some supermarkets now sell "
            "vegetables that look unusual at lower prices, and several apps connect restaurants with customers "
            "who can buy unsold meals in the evening. These small changes reduce waste without asking "
            "consumers to give up convenience."
        ),
        options=[
            ("A", "Consumers must accept higher prices."),
            ("B", "Small changes can reduce food waste."),
            ("C", "Supermarkets should stop selling vegetables."),
            ("D", "Restaurants waste more food than homes."),
        ],
        answer="B",
        explanation="文中用超市与餐厅的例子说明小改变也能减少食物浪费。",
        tags=["B 卷阅读"],
        score="30",
    )

    pool["CET6"]["pre_vocabulary"] = _add_question(
        db,
        media_dir,
        track="CET6",
        skill="vocabulary",
        resource=r6r,
        prompt="选择最合适的词：The report uses ______ figures that are difficult to check.",
        options=[("A", "ambiguous"), ("B", "sustainable"), ("C", "inevitable"), ("D", "substantial")],
        answer="A",
        explanation="ambiguous 表示含糊不清，与“难以核对”呼应。",
        tags=["A 卷词汇"],
        score="20",
    )
    pool["CET6"]["post_vocabulary"] = _add_question(
        db,
        media_dir,
        track="CET6",
        skill="vocabulary",
        resource=r6r,
        prompt="选择最合适的词：Without regular maintenance, the equipment will ______ quickly.",
        options=[("A", "deteriorate"), ("B", "fluctuate"), ("C", "allocate"), ("D", "mitigate")],
        answer="A",
        explanation="deteriorate 表示恶化、变坏，符合缺少维护的设备。",
        tags=["B 卷词汇"],
        score="20",
    )

    pool["CET6"]["pre_writing"] = _add_question(
        db,
        media_dir,
        track="CET6",
        skill="writing",
        resource=r6w,
        prompt=(
            "Some students prefer studying alone, while others prefer studying in groups. Discuss both views "
            "and give your own opinion. (150 words)"
        ),
        guiding=["分别说明两种方式的优点", "给出个人立场", "用例子支撑"],
        tags=["A 卷写作"],
        score="10",
    )
    pool["CET6"]["post_writing"] = _add_question(
        db,
        media_dir,
        track="CET6",
        skill="writing",
        resource=r6w,
        prompt="Write about how students can balance part-time work and study. (150 words)",
        guiding=["提出两到三条平衡策略", "说明可能的困难", "给出结论"],
        tags=["B 卷写作"],
        score="10",
    )
    pool["CET6"]["pre_speaking"] = _add_question(
        db,
        media_dir,
        track="CET6",
        skill="speaking",
        resource=r6w,
        prompt="Talk about a time you felt nervous before an exam and how you handled it.",
        guiding=["情境描述", "应对方法", "结果与反思"],
        tags=["A 卷口语"],
        score="10",
    )
    pool["CET6"]["post_speaking"] = _add_question(
        db,
        media_dir,
        track="CET6",
        skill="speaking",
        resource=r6w,
        prompt="Describe how you plan your daily study time.",
        guiding=["时间分配", "优先级判断", "执行效果"],
        tags=["B 卷口语"],
        score="10",
    )

    pool["CET4"]["pre_listening"] = _add_question(
        db,
        media_dir,
        track="CET4",
        skill="listening",
        resource=r4l,
        prompt="听录音，回答问题：去机场的火车多久一班？",
        options=[("A", "每 15 分钟"), ("B", "每 30 分钟"), ("C", "每 40 分钟"), ("D", "每小时")],
        answer="B",
        explanation="对话说明火车每 30 分钟一班，路程约 40 分钟。",
        sentences=[
            "The train to the airport leaves every thirty minutes.",
            "How long does the journey take?",
            "About forty minutes, but allow extra time during rush hour.",
            "I'll take the one at seven then.",
        ],
        tags=["A 卷听力"],
        score="30",
    )
    pool["CET4"]["post_listening"] = _add_question(
        db,
        media_dir,
        track="CET4",
        skill="listening",
        resource=r4l,
        prompt="听录音，回答问题：罚款多少钱？",
        options=[("A", "1 元"), ("B", "2 元"), ("C", "3 元"), ("D", "4 元")],
        answer="C",
        explanation="图书逾期三天，每天 1 元，共 3 元。",
        sentences=[
            "I'd like to return this book, but it is three days late.",
            "The fine is one yuan per day, so that will be three yuan.",
            "Can I renew it instead?",
            "Of course, but you need to pay the fine first.",
        ],
        tags=["B 卷听力"],
        score="30",
    )
    pool["CET4"]["pre_reading"] = _add_question(
        db,
        media_dir,
        track="CET4",
        skill="reading",
        resource=r4r,
        prompt="What do teachers suggest?",
        passage=(
            "Online learning gives students the freedom to study at any time. However, freedom also requires "
            "self-discipline. Without a fixed timetable, some students delay their work until the last day. "
            "Teachers suggest setting a weekly goal, turning off phone notifications during study time, and "
            "joining a small study group that meets online. These habits help students keep pace with the course."
        ),
        options=[
            ("A", "Studying only at night."),
            ("B", "Setting weekly goals and reducing distractions."),
            ("C", "Taking fewer courses."),
            ("D", "Avoiding online groups."),
        ],
        answer="B",
        explanation="老师建议设定每周目标、关闭通知并加入小组，以保持进度。",
        tags=["A 卷阅读"],
        score="30",
    )
    pool["CET4"]["post_reading"] = _add_question(
        db,
        media_dir,
        track="CET4",
        skill="reading",
        resource=r4r,
        prompt="Why do some universities give credit for volunteering?",
        passage=(
            "Volunteering is often described as helping others, but it can also help the volunteers "
            "themselves. Students who work at community centres report better communication skills and more "
            "confidence. They also learn how to plan activities and solve problems in real situations. For "
            "these reasons, some universities give credit for long-term volunteering, although short one-day "
            "activities are usually not counted."
        ),
        options=[
            ("A", "Because it is easy to organize."),
            ("B", "Because volunteers gain practical skills."),
            ("C", "Because students need free time."),
            ("D", "Because community centres ask for it."),
        ],
        answer="B",
        explanation="大学认可长期志愿服务，是因为学生能获得沟通与解决问题等实际能力。",
        tags=["B 卷阅读"],
        score="30",
    )
    pool["CET4"]["pre_vocabulary"] = _add_question(
        db,
        media_dir,
        track="CET4",
        skill="vocabulary",
        resource=r4r,
        prompt="选择最合适的词：The project received a ______ amount of funding, enough to last two years.",
        options=[("A", "substantial"), ("B", "reluctant"), ("C", "ambiguous"), ("D", "temporary")],
        answer="A",
        explanation="substantial 表示大量的，与“足够维持两年”一致。",
        tags=["A 卷词汇"],
        score="20",
    )
    pool["CET4"]["post_vocabulary"] = _add_question(
        db,
        media_dir,
        track="CET4",
        skill="vocabulary",
        resource=r4r,
        prompt="选择最合适的词：He was ______ to speak in public at first.",
        options=[("A", "reluctant"), ("B", "sustainable"), ("C", "coherent"), ("D", "inevitable")],
        answer="A",
        explanation="reluctant 表示不情愿的，符合“起初不愿公开讲话”。",
        tags=["B 卷词汇"],
        score="20",
    )
    pool["CET4"]["pre_writing"] = _add_question(
        db,
        media_dir,
        track="CET4",
        skill="writing",
        resource=r4w,
        prompt="Write about one way to keep a healthy daily routine. (120 words)",
        guiding=["选择一个具体习惯", "说明做法与好处", "给出坚持建议"],
        tags=["A 卷写作"],
        score="10",
    )
    pool["CET4"]["post_writing"] = _add_question(
        db,
        media_dir,
        track="CET4",
        skill="writing",
        resource=r4w,
        prompt="Write about the advantages of studying with a partner. (120 words)",
        guiding=["列出两到三个优点", "举例说明", "简短结论"],
        tags=["B 卷写作"],
        score="10",
    )
    pool["CET4"]["pre_speaking"] = _add_question(
        db,
        media_dir,
        track="CET4",
        skill="speaking",
        resource=r4w,
        prompt="Describe a place where you like to study.",
        guiding=["地点描述", "为什么适合学习", "使用频率"],
        tags=["A 卷口语"],
        score="10",
    )
    pool["CET4"]["post_speaking"] = _add_question(
        db,
        media_dir,
        track="CET4",
        skill="speaking",
        resource=r4w,
        prompt="Talk about a skill you want to improve this term.",
        guiding=["技能说明", "当前水平", "提升计划"],
        tags=["B 卷口语"],
        score="10",
    )

    pool["IELTS"]["pre_listening"] = _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="listening",
        resource=ril,
        prompt="Listen and answer: What should students bring themselves?",
        options=[("A", "Lunch"), ("B", "Water"), ("C", "Shoes"), ("D", "Tickets")],
        answer="B",
        explanation="录音说明午餐由活动提供，学生需自带饮用水。",
        sentences=[
            "The field trip will start at eight thirty from the main gate.",
            "Please bring a notebook and wear comfortable shoes.",
            "Lunch will be provided, but you need to bring your own water.",
            "We expect to return by five in the afternoon.",
        ],
        tags=["A 卷听力"],
        score="30",
    )
    pool["IELTS"]["post_listening"] = _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="listening",
        resource=ril,
        prompt="Listen and answer: Where will the workshop be held?",
        options=[("A", "Room 204"), ("B", "Room 240"), ("C", "The library"), ("D", "Online")],
        answer="A",
        explanation="通知说明写作工作坊改到 204 教室。",
        sentences=[
            "The writing workshop has been moved to Room 204.",
            "It will start fifteen minutes later than planned.",
            "Participants should submit a short draft before Friday.",
            "Feedback will be given in the following session.",
        ],
        tags=["B 卷听力"],
        score="30",
    )
    pool["IELTS"]["pre_reading"] = _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="reading",
        resource=riw,
        prompt="Why are specific campaigns more successful?",
        passage=(
            "Recycling is most effective when materials are sorted correctly. A single dirty container can "
            "spoil a whole batch of paper. Cities therefore spend a large part of their recycling budget on "
            "public education. Campaigns that show exactly which items belong in which bin have been more "
            "successful than general messages about saving the planet, because they answer the question people "
            "actually ask: where does this go?"
        ),
        options=[
            ("A", "They cost less money."),
            ("B", "They tell people exactly where items belong."),
            ("C", "They use famous people."),
            ("D", "They focus on saving money."),
        ],
        answer="B",
        explanation="具体指引回答“这个该扔哪”，因此比泛泛宣传更有效。",
        tags=["A 卷阅读"],
        score="30",
    )
    pool["IELTS"]["post_reading"] = _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="reading",
        resource=riw,
        prompt="What is the effect of timed tickets?",
        passage=(
            "Many museums now offer free entry on certain days. While this increases the number of visitors, "
            "it can also make the experience less pleasant, as crowded rooms are difficult to enjoy. Some "
            "museums have responded by introducing timed tickets, which allow visitors to choose a one-hour "
            "slot. Early evidence suggests that visitors stay longer and report higher satisfaction, even "
            "though the total number of visitors changes little."
        ),
        options=[
            ("A", "Fewer people visit the museum."),
            ("B", "Visitors stay longer and are more satisfied."),
            ("C", "Entry becomes more expensive."),
            ("D", "Museums close earlier."),
        ],
        answer="B",
        explanation="分时票让参观者停留更久、满意度更高，总人数变化不大。",
        tags=["B 卷阅读"],
        score="30",
    )
    pool["IELTS"]["pre_vocabulary"] = _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="vocabulary",
        resource=riw,
        prompt="Choose the best word: We need a ______ approach that does not damage the environment.",
        options=[("A", "sustainable"), ("B", "reluctant"), ("C", "ambiguous"), ("D", "temporary")],
        answer="A",
        explanation="sustainable 表示可持续的，符合不破坏环境的方式。",
        tags=["A 卷词汇"],
        score="20",
    )
    pool["IELTS"]["post_vocabulary"] = _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="vocabulary",
        resource=riw,
        prompt="Choose the best word: Prices ______ with the seasons, so book early.",
        options=[("A", "fluctuate"), ("B", "deteriorate"), ("C", "allocate"), ("D", "mitigate")],
        answer="A",
        explanation="fluctuate 表示波动，符合价格随季节变化。",
        tags=["B 卷词汇"],
        score="20",
    )
    pool["IELTS"]["pre_writing"] = _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="writing",
        resource=riw,
        prompt="Write about the advantages and disadvantages of online learning. (250 words)",
        guiding=["分别列出优缺点", "给出平衡结论", "使用具体例子"],
        tags=["A 卷写作"],
        score="10",
    )
    pool["IELTS"]["post_writing"] = _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="writing",
        resource=riw,
        prompt=(
            "Some people believe that children should start learning a foreign language at primary school. "
            "Discuss both views. (250 words)"
        ),
        guiding=["说明支持与反对理由", "给出个人观点", "结论呼应"],
        tags=["B 卷写作"],
        score="10",
    )
    pool["IELTS"]["pre_speaking"] = _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="speaking",
        resource=ril,
        prompt="Talk about a recent change in your daily routine.",
        guiding=["变化内容", "原因", "影响"],
        tags=["A 卷口语"],
        score="10",
    )
    pool["IELTS"]["post_speaking"] = _add_question(
        db,
        media_dir,
        track="IELTS",
        skill="speaking",
        resource=ril,
        prompt="Describe a useful website you often visit.",
        guiding=["网站用途", "使用频率", "帮助在哪里"],
        tags=["B 卷口语"],
        score="10",
    )
    return pool


def _seed_assessments(db: Session, pool: dict) -> None:
    titles = {
        "CET6": "大学英语六级综合前后测",
        "CET4": "大学英语四级综合前后测",
        "IELTS": "雅思综合前后测",
    }
    now = datetime.now(timezone.utc)
    for track in ("CET6", "CET4", "IELTS"):
        blueprint = AssessmentBlueprint(
            blueprint_no=next_business_no(db, "ABP"),
            title=titles[track],
            exam_track=track,
            version="v1",
            skill_type="combined",
            question_count=5,
            total_points=Decimal("100"),
            duration_minutes=45,
            rubric_version=f"RUBRIC-{track}-v1",
        )
        db.add(blueprint)
        db.flush()
        for phase, variant in (("pre", "A"), ("post", "B")):
            form = TestForm(
                form_no=next_business_no(db, "TST"),
                blueprint_id=blueprint.id,
                variant=variant,
                status="approved",
                difficulty_profile={"easy": 1, "medium": 3, "hard": 1},
                approved_at=now,
            )
            db.add(form)
            db.flush()
            for position, skill in enumerate(
                ("listening", "reading", "vocabulary", "writing", "speaking"), start=1
            ):
                question = pool[track][f"{phase}_{skill}"]
                db.add(
                    TestFormQuestion(
                        test_form_id=form.id,
                        question_id=question.id,
                        position=position,
                        points=Decimal(str(question.score_value)),
                    )
                )
        db.flush()


def seed(db: Session, media_dir: Path | None = None, reset: bool = False) -> dict:
    media_dir = media_dir or settings.media_dir
    if reset:
        _reset(db)
    learner = Learner(learner_no=DEMO_LEARNER_NO, display_name="林小满")
    if settings.app_environment.lower() in {"development", "dev", "test"}:
        from .services.auth import hash_password

        learner.email = "mini@demo.local"
        learner.password_salt, learner.password_hash = hash_password("mini-demo-1234")
    db.add(learner)
    db.flush()
    resources = {}
    keys = [
        "cet6_listening",
        "cet6_reading",
        "cet6_writing",
        "cet4_listening",
        "cet4_reading",
        "cet4_writing",
        "ielts_listening",
        "ielts_reading",
        "cet_official",
        "bbc",
        "british_council",
        "bubei",
        "sparke",
    ]
    for key, data in zip(keys, RESOURCES):
        resources[key] = _add_resource(db, data)

    for lemma, phonetic, part_of_speech, definitions, examples, exam_tracks, frequency in VOCABULARY:
        db.add(
            VocabularyEntry(
                vocabulary_no=next_business_no(db, "VOC"),
                lemma=lemma,
                phonetic=phonetic,
                part_of_speech=part_of_speech,
                definitions=definitions,
                examples=examples,
                source="LinguaHub 自编示例词条",
                exam_tracks=exam_tracks,
                frequency=frequency,
            )
        )
    db.flush()

    _seed_plan(db, learner)
    pool = _seed_questions(db, media_dir, resources)
    _seed_assessments(db, pool)
    _apply_question_metadata(db)

    db.add(
        ExternalExamResult(
            result_no=next_business_no(db, "EXR"),
            learner_id=learner.id,
            exam_track="CET4",
            exam_date=date(2026, 6, 15),
            total_score=Decimal("480"),
            scale_id=SCALE_BY_TRACK["CET4"],
            evidence_ref="成绩单纸质版，暂未上传",
            note="外部成绩仅作参考，不并入软件内前后测量尺。",
        )
    )
    db.commit()
    return {
        "learner_no": learner.learner_no,
        "resources": len(resources),
        "vocabulary": len(VOCABULARY),
    }


if __name__ == "__main__":
    import argparse

    from .db import SessionLocal

    parser = argparse.ArgumentParser(description="写入 EL 演示种子数据")
    parser.add_argument("--reset", action="store_true", help="先清空再写入")
    args = parser.parse_args()
    with SessionLocal() as session:
        result = seed(session, reset=args.reset)
    print(result)
