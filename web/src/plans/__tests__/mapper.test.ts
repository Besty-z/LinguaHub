import { describe, expect, test } from 'vitest'
import {
  examLabel,
  examScoreRange,
  planStatusLabel,
  skillLabel,
} from '../mapper'
import type { ExamTrack, PlanStatus, SkillType } from '../types'

describe('examLabel', () => {
  test.each<[ExamTrack, string]>([
    ['CET4', '大学英语四级'],
    ['CET6', '大学英语六级'],
    ['IELTS', '雅思'],
  ])('%s -> %s', (code, label) => {
    expect(examLabel(code)).toBe(label)
  })
})

describe('skillLabel', () => {
  test.each<[SkillType, string]>([
    ['LISTENING', '听力'],
    ['SPEAKING', '口语'],
    ['READING', '阅读'],
    ['WRITING', '写作'],
    ['VOCABULARY', '词汇'],
  ])('%s -> %s', (code, label) => {
    expect(skillLabel(code)).toBe(label)
  })
})

describe('planStatusLabel', () => {
  test.each<[PlanStatus, string]>([
    ['Draft', '草稿'],
    ['Active', '进行中'],
    ['Paused', '已暂停'],
    ['Completed', '已完成'],
    ['Cancelled', '已取消'],
  ])('%s -> %s', (code, label) => {
    expect(planStatusLabel(code)).toBe(label)
  })
})

describe('examScoreRange', () => {
  test.each<[ExamTrack, { min: number; max: number; step: number }]>([
    ['CET4', { min: 220, max: 710, step: 1 }],
    ['CET6', { min: 220, max: 710, step: 1 }],
    ['IELTS', { min: 0, max: 9, step: 0.5 }],
  ])('%s', (exam, expected) => {
    expect(examScoreRange(exam)).toEqual(expected)
  })
})
