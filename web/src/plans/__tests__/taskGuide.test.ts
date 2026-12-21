import { describe, expect, test } from 'vitest'
import { guideTask } from '../taskGuide'

describe('guideTask 任务入口', () => {
  test('补齐耗时、完成条件、推荐原因与带考试方向的落地页', () => {
    const task = guideTask(
      { id: 't1', title: '阅读限时训练', skill: 'READING', done: false },
      'CET6',
    )
    expect(task.focus).toBe('阅读专项')
    expect(task.minutes).toBe(15)
    expect(task.detail).toBeTruthy()
    expect(task.completion).toBeTruthy()
    expect(task.reason).toContain('首次安排')
    expect(task.actionLabel).toBe('开始学习')
    expect(task.href).toBe('/practice/reading?track=CET6')
  })

  test('已开始的专项显示“继续学习”，链接仍直达对应练习页', () => {
    const task = guideTask(
      { id: 't2', title: '写作结构与句型训练', skill: 'WRITING', done: false },
      'IELTS',
      { started: true, week: 2 },
    )
    expect(task.actionLabel).toBe('继续学习')
    expect(task.href).toBe('/practice/writing?track=IELTS')
    expect(task.week).toBe(2)
  })

  test('词汇任务落到生词复习而不是练习页', () => {
    const task = guideTask(
      { id: 't3', title: '核心词汇学习与复习', skill: 'VOCABULARY', done: false },
      'CET4',
    )
    expect(task.href).toBe('/vocabulary/review?track=CET4')
  })
})
