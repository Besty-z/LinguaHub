import type { ExamTrack, SkillType, TodayTask } from './types'

// 离线（fixture）模式下的任务蓝图：与后端 services/plan_tasks.py 保持一致的口径。
// 真实后端会补上具体题目编号并给出「继续学习」判定，这里只保证本地也能一键进入练习。
export const SKILL_GUIDE: Record<
  SkillType,
  { focus: string; detail: string; minutes: number; completion: string; href: string }
> = {
  LISTENING: {
    focus: '听力精听',
    detail: '精听 1 段音频，抓转折与数字信息',
    minutes: 20,
    completion: '提交 1 道听力题并看原文',
    href: '/practice/listening',
  },
  SPEAKING: {
    focus: '口语表达',
    detail: '就 1 个话题连续说 60 秒',
    minutes: 15,
    completion: '提交 1 次口语作答记录',
    href: '/practice/speaking',
  },
  READING: {
    focus: '阅读专项',
    detail: '完成 1 篇阅读，重点练定位题',
    minutes: 15,
    completion: '提交 1 道阅读题并看解析',
    href: '/practice/reading',
  },
  WRITING: {
    focus: '写作专项',
    detail: '完成 1 篇作文（≥120 词）',
    minutes: 25,
    completion: '提交 1 篇作文，可再生成 AI 反馈',
    href: '/practice/writing',
  },
  VOCABULARY: {
    focus: '词汇巩固',
    detail: '学 15 个新词，5 个当天回顾',
    minutes: 10,
    completion: '新词进生词本并复习一轮',
    href: '/vocabulary/review',
  },
}

export function guideTask(
  base: Pick<TodayTask, 'id' | 'title' | 'skill' | 'done'>,
  exam: ExamTrack | null,
  options: { week?: number; scheduledDate?: string | null; started?: boolean } = {},
): TodayTask {
  const guide = SKILL_GUIDE[base.skill]
  const href = exam ? `${guide.href}?track=${exam}` : guide.href
  return {
    ...base,
    focus: guide.focus,
    detail: guide.detail,
    minutes: guide.minutes,
    completion: guide.completion,
    reason: options.started
      ? '已练过这个专项，按计划继续推进'
      : '首次安排，先完整做一次',
    actionLabel: options.started ? '继续学习' : '开始学习',
    href,
    questionNo: null,
    week: options.week ?? null,
    scheduledDate: options.scheduledDate ?? null,
  }
}
