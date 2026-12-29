/**
 * 码 → 中文映射：所有面向用户的枚举展示都通过 lbl() 输出，
 * 禁止在页面里直接渲染后端 code。
 */
export const LBL: Record<string, Record<string, string>> = {
  examTrack: {
    CET4: "大学英语四级",
    CET6: "大学英语六级",
    IELTS: "雅思",
  },
  skill: {
    listening: "听力",
    speaking: "口语",
    reading: "阅读",
    writing: "写作",
    vocabulary: "词汇",
    combined: "综合",
  },
  difficulty: {
    easy: "简单",
    medium: "中等",
    hard: "困难",
  },
  questionType: {
    long_reading: "长篇阅读",
    paragraph_matching: "段落匹配",
    banked_cloze: "选词填空",
    short_dialogue: "短篇对话",
    long_lecture: "长篇讲座",
    argumentative: "议论文",
    expository: "说明文",
    applied_writing: "应用文",
    composition: "作文",
    translation: "翻译",
  },
  accessMethod: {
    link: "外部链接",
    hosted: "站内托管",
  },
  permissionStatus: {
    draft: "待核验",
    verified: "已核验",
    published: "已发布",
    rejected: "不采用",
    withdrawn: "已下架",
  },
  mistakeStatus: {
    new: "待复习",
    reviewing: "复习中",
    cleared: "已掌握",
  },
  mistakeSource: {
    online: "线上错题",
    offline: "线下错题",
  },
  resourceSource: {
    online: "线上资料",
    offline: "线下资料",
  },
  vocabStatus: {
    new: "新词",
    reviewing: "复习中",
    mastered: "已掌握",
  },
  phase: {
    pre: "前测",
    post: "后测",
  },
  attemptStatus: {
    graded: "已评分",
    pending_review: "待评分",
  },
  contentKind: {
    objective: "客观题",
    subjective: "主观题（待评分）",
    listening: "听力题",
  },
  scale: {
    "CET4-710": "四级 710 分制",
    "CET6-710": "六级 710 分制",
    "IELTS-9": "雅思 9 分制",
  },
};

export function lbl(group: keyof typeof LBL, code: string | null | undefined): string {
  if (!code) return "未填写";
  return LBL[group]?.[code] ?? "未知";
}
