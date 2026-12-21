export type ExamTrack = 'CET4' | 'CET6' | 'IELTS'

export type SkillType = 'LISTENING' | 'SPEAKING' | 'READING' | 'WRITING' | 'VOCABULARY'

export type PlanStatus = 'Draft' | 'Active' | 'Paused' | 'Completed' | 'Cancelled'

export interface PlanInput {
  exam: ExamTrack
  startLevel: string
  targetScore: number
  weeks: number
  dailyMinutes: number
}

export interface Plan extends PlanInput {
  planNo: string
  status: PlanStatus
  createdAt: string
}

export interface SkillProgress {
  skill: SkillType
  percent: number
}

export interface TodayTask {
  id: string
  title: string
  skill: SkillType
  done: boolean
  /** 页面标题，如「阅读专项」 */
  focus?: string
  /** 具体做什么 */
  detail?: string
  /** 预计耗时（分钟） */
  minutes?: number
  /** 完成条件 */
  completion?: string
  /** 推荐原因（引用真实练习/错题数据） */
  reason?: string
  /** 「开始学习」或「继续学习」 */
  actionLabel?: string
  /** 直达具体题目/作文/口语的链接 */
  href?: string
  questionNo?: string | null
  week?: number | null
  scheduledDate?: string | null
}

export interface Overview {
  currentPlan: Plan | null
  todayTasks: TodayTask[]
  nextTask: TodayTask | null
  skillProgress: SkillProgress[]
  reviewCount: number
}

export interface WeekScheduleItem {
  week: number
  focus: SkillType
  tasks: string[]
}

export interface ScoreRange {
  min: number
  max: number
  step: number
}
