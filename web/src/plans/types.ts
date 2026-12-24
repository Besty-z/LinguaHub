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

export type ActivityStatus = 'pending' | 'in_progress' | 'completed' | 'skipped'

export interface TodayTask {
  id: string
  title: string
  skill: SkillType
  done: boolean
  /** 任务状态：待做 / 进行中 / 已完成 / 已跳过 */
  status?: ActivityStatus
  /** 跳过原因 */
  skipReason?: string | null
  /** 完成来源：manual 手动标记 / practice 真实练习自动完成 */
  completionSource?: 'manual' | 'practice' | null
  /** 是否达标：做完不等于掌握 */
  achieved?: boolean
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

export interface ActivityPatch {
  status?: ActivityStatus
  reason?: string
  scheduledDate?: string
  /** 自定义学习内容：改标题或换技能 */
  title?: string
  skill?: SkillType
}

export interface ActivityInput {
  title: string
  skill: SkillType
  scheduledDate?: string | null
}

export interface Overview {
  currentPlan: Plan | null
  todayTasks: TodayTask[]
  /** 昨天及更早、还没做完的待补做任务 */
  overdueTasks: TodayTask[]
  nextTask: TodayTask | null
  /** 已完成但未达标时的复习提示 */
  reviewHint?: string | null
  skillProgress: SkillProgress[]
  reviewCount: number
}

export interface TrimSummary {
  minutes: number
  kept: number
  postponed: number
  skipped: number
  keptIds: string[]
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
