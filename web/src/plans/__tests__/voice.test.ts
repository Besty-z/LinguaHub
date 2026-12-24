import { describe, expect, test } from 'vitest'
import { parsePlanSpeech } from '../voice'

describe('语音创建计划', () => {
  test('雅思口语化描述能识别考试、目标分、每天时长和周期', () => {
    expect(parsePlanSpeech('雅思，目标六点五分，每天一小时，八周')).toMatchObject({
      exam: 'IELTS',
      targetScore: 6.5,
      dailyMinutes: 60,
      weeks: 8,
    })
  })

  test('中文数字与「一个半小时」能换算成可提交的数值', () => {
    expect(parsePlanSpeech('我想考六级，目标五百分，每天一个半小时，准备六周')).toMatchObject({
      exam: 'CET6',
      targetScore: 500,
      dailyMinutes: 90,
      weeks: 6,
    })
  })

  test('同时提到四级起点和六级目标时按目标选考试方向', () => {
    const parsed = parsePlanSpeech('目前四级450分，目标六级500分，每天40分钟，两周')
    expect(parsed).toMatchObject({
      exam: 'CET6',
      targetScore: 500,
      dailyMinutes: 40,
      weeks: 2,
    })
    expect(parsed.startLevel).toContain('四级450分')
  })

  test('没有有效信息时不乱填字段', () => {
    expect(parsePlanSpeech('今天有点困')).toEqual({})
  })
})
