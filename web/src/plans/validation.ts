import { t } from '../i18n'
import { examScoreRange } from './mapper'
import type { PlanInput } from './types'

export type PlanErrors = Partial<Record<keyof PlanInput, string>>

export function validatePlanInput(input: PlanInput): PlanErrors {
  const errors: PlanErrors = {}

  if (!input.startLevel.trim()) {
    errors.startLevel = t('validation.required')
  }

  const range = examScoreRange(input.exam)
  if (input.targetScore < range.min || input.targetScore > range.max) {
    errors.targetScore = t('validation.scoreRange')
  }

  if (!Number.isInteger(input.weeks) || input.weeks < 1 || input.weeks > 52) {
    errors.weeks = t('validation.weeksRange')
  }

  if (!Number.isInteger(input.dailyMinutes) || input.dailyMinutes < 15 || input.dailyMinutes > 480) {
    errors.dailyMinutes = t('validation.minutesRange')
  }

  return errors
}

export function hasErrors(errors: PlanErrors): boolean {
  return Object.keys(errors).length > 0
}
