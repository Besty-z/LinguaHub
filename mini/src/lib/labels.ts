export const LBL: Record<string, string> = {
  CET4:'大学英语四级', CET6:'大学英语六级', IELTS:'雅思',
  listening:'听力', reading:'阅读', writing:'写作', speaking:'口语', vocabulary:'词汇', combined:'综合',
  LISTENING:'听力', READING:'阅读', WRITING:'写作', SPEAKING:'口语', VOCABULARY:'词汇',
  Draft:'草稿', Active:'进行中', Paused:'已暂停', Completed:'已完成', Cancelled:'已取消',
  new:'待复习', reviewing:'复习中', mastered:'已掌握', cleared:'已掌握', graded:'已评分', pending_review:'待评分',
  in_progress:'进行中', completed:'已完成', failed:'可重试', beginner:'初级', intermediate:'中级', advanced:'高级',
  pre:'前测', post:'后测', learner:'我', assistant:'口语助手', daily:'日常交流', campus:'校园生活',
  travel:'旅行出行', interview:'面试练习', cet_topic:'四六级话题', ielts_topic:'雅思口语话题', free:'自由话题',
  verified:'已核验', published:'已发布', pending:'待核验', draft:'待核验', rejected:'不采用', withdrawn:'已下架',
  link:'来源链接', hosted:'站内资料', turn_suggestion:'表达建议', session_summary:'练习总结', formative_score:'文字形成性评分',
  audio:'音频', video:'视频', text:'文本', pdf:'文档', article:'文章', website:'网站', interactive:'互动练习',
  '站内音频 + 原文':'站内音频与原文', '站内题目':'站内题目', '站内音频 + 话题':'站内音频与话题', '外部链接':'外部链接',
  content:'内容完成', task_completion:'内容完成', grammar:'语法准确', structure:'结构连贯', coherence:'文字连贯',
  noun:'名词', verb:'动词', adjective:'形容词', adverb:'副词', 'n.':'名词', 'v.':'动词', 'adj.':'形容词', 'adv.':'副词',
};
export const lbl = (value: unknown): string => typeof value === 'string' ? (LBL[value] || '未分类') : '暂无';
export const exams = ['CET4', 'CET6', 'IELTS'];
export const examLabels = exams.map(lbl);
export const skills = ['listening','reading','writing','speaking','vocabulary'];
export const skillLabels = skills.map(lbl);
