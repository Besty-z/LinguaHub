import { describe, expect, test } from 'vitest'
import { hasErrors, validatePlanInput } from '../validation'
import type { PlanInput } from '../types'

const validCET: PlanInput = {
  exam: 'CET4',
  startLevel: 'CET-4 450',
  targetScore: 550,
  weeks: 12,
  dailyMinutes: 60,
}

describe('validatePlanInput', () => {
  test('空 startLevel -> 有 error', () => {
    const input = { ...validCET, startLevel: '   ' }
    const errors = validatePlanInput(input)
    expect(hasErrors(errors)).toBe(true)
    expect(errors.startLevel).toBeTruthy()
  })

  test('CET targetScore 超量尺（999）-> 有 error', () => {
    const input = { ...validCET, targetScore: 999 }
    const errors = validatePlanInput(input)
    expect(hasErrors(errors)).toBe(true)
    expect(errors.targetScore).toBeTruthy()
  })

  test('IELTS targetScore 超量尺（15）-> 有 error', () => {
    const input: PlanInput = {
      exam: 'IELTS',
      startLevel: '5.5',
      targetScore: 15,
      weeks: 8,
      dailyMinutes: 60,
    }
    const errors = validatePlanInput(input)
    expect(hasErrors(errors)).toBe(true)
    expect(errors.targetScore).toBeTruthy()
  })

  test('weeks < 1 -> 有 error', () => {
    const input = { ...validCET, weeks: 0 }
    const errors = validatePlanInput(input)
    expect(hasErrors(errors)).toBe(true)
    expect(errors.weeks).toBeTruthy()
  })

  test('weeks > 52 -> 有 error', () => {
    const input = { ...validCET, weeks: 53 }
    const errors = validatePlanInput(input)
    expect(hasErrors(errors)).toBe(true)
    expect(errors.weeks).toBeTruthy()
  })

  test('dailyMinutes < 15 -> 有 error', () => {
    const input = { ...validCET, dailyMinutes: 10 }
    const errors = validatePlanInput(input)
    expect(hasErrors(errors)).toBe(true)
    expect(errors.dailyMinutes).toBeTruthy()
  })

  test('dailyMinutes > 480 -> 有 error', () => {
    const input = { ...validCET, dailyMinutes: 500 }
    const errors = validatePlanInput(input)
    expect(hasErrors(errors)).toBe(true)
    expect(errors.dailyMinutes).toBeTruthy()
  })

  test('合法 CET 输入 -> 空 errors', () => {
    const errors = validatePlanInput(validCET)
    expect(hasErrors(errors)).toBe(false)
    expect(errors).toEqual({})
  })

  test('IELTS targetScore 6.5（小数 step 0.5）-> 通过', () => {
    const input: PlanInput = {
      exam: 'IELTS',
      startLevel: '5.5',
      targetScore: 6.5,
      weeks: 10,
      dailyMinutes: 90,
    }
    const errors = validatePlanInput(input)
    expect(hasErrors(errors)).toBe(false)
  })
})
