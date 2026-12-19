import { t } from '../i18n'
import type { ExamTrack, PlanStatus, SkillType, ScoreRange } from './types'

export const EXAM_TRACKS: ExamTrack[] = ['CET4', 'CET6', 'IELTS']

export const SKILL_TYPES: SkillType[] = ['LISTENING', 'SPEAKING', 'READING', 'WRITING', 'VOCABULARY']

export const PLAN_STATUSES: PlanStatus[] = ['Draft', 'Active', 'Paused', 'Completed', 'Cancelled']

export function examLabel(exam: ExamTrack): string {
  return t(`exam.${exam}` as const)
}

export function skillLabel(skill: SkillType): string {
  return t(`skill.${skill}` as const)
}

export function planStatusLabel(status: PlanStatus): string {
  return t(`plan.status.${status}` as const)
}

export function examScoreRange(exam: ExamTrack): ScoreRange {
  switch (exam) {
    case 'CET4':
    case 'CET6':
      return { min: 220, max: 710, step: 1 }
    case 'IELTS':
      return { min: 0, max: 9, step: 0.5 }
    default:
      return { min: 0, max: 100, step: 1 }
  }
}
