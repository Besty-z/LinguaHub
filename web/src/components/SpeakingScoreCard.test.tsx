import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import SpeakingScoreCard, { parseSpeakingScore, type SpeakingScore } from './SpeakingScoreCard'

const score: SpeakingScore = {
  task_completion: { score: 4, evidence: '回答切题。' },
  vocabulary: { score: 3, evidence: '词汇准确。' },
  grammar: { score: 4, evidence: '语法基本准确。' },
  coherence: { score: 4, evidence: '表达有条理。' },
  strengths: ['给出具体例子。'],
  improvements: ['增加连接词。'],
  sample_notice: '只评文字内容。',
  total: 15,
  max_total: 20,
  score_type: 'formative_text_only',
}

describe('口语形成性评分卡', () => {
  test('展示总分、中文分项和文字评分边界', () => {
    render(<SpeakingScoreCard score={score} />)
    expect(screen.getByTestId('speaking-score-total')).toHaveTextContent('15')
    expect(screen.getByText('内容与任务完成')).toBeInTheDocument()
    expect(screen.getByText(/不评价发音/)).toBeInTheDocument()
  })

  test('解析结构化评分并拒绝非形成性评分', () => {
    expect(parseSpeakingScore(JSON.stringify(score))?.total).toBe(15)
    expect(parseSpeakingScore(JSON.stringify({ ...score, score_type: 'official_ielts' }))).toBeNull()
    expect(parseSpeakingScore(JSON.stringify({ ...score, total: 20 }))).toBeNull()
    expect(parseSpeakingScore('not-json')).toBeNull()
  })
})
