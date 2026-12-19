import { SKILL_TYPES, skillLabel } from './mapper'
import type { Plan, SkillType, WeekScheduleItem } from './types'

const SKILLS: SkillType[] = ['LISTENING', 'SPEAKING', 'READING', 'WRITING', 'VOCABULARY']

function weeklyTasks(focus: SkillType): string[] {
  const label = skillLabel(focus)
  const plan: Record<SkillType, string[]> = {
    LISTENING: ['精听 2 篇真题听力', '泛听英文播客 30 分钟', '整理听力高频词'],
    SPEAKING: ['跟读模仿 2 段音频', '完成 5 个口语话题练习', '录音复盘发音'],
    READING: ['精读 2 篇长文章', '限时完成 1 套阅读题', '整理阅读逻辑框架'],
    WRITING: ['背诵 5 个高分句型', '完成 1 篇小作文', '写作修改与润色'],
    VOCABULARY: ['学习 40 个新词', '复习前 3 周词汇', '词汇拼写测验'],
  }
  return plan[focus] ?? [`${label}专项练习`, `${label}错题复盘`]
}

export function buildWeekSchedule(plan: Plan): WeekScheduleItem[] {
  const schedule: WeekScheduleItem[] = []
  for (let w = 1; w <= plan.weeks; w++) {
    const focus = SKILLS[(w - 1) % SKILLS.length]
    const tasks = weeklyTasks(focus)
    schedule.push({ week: w, focus, tasks })
  }
  return schedule
}

export { SKILL_TYPES }
