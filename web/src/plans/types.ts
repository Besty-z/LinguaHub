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
}

export interface Overview {
  currentPlan: Plan | null
  todayTasks: TodayTask[]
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
