import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { beforeEach, expect, test, vi } from 'vitest'
import JourneyPage, { percent, type Run } from './Journey'
import { api } from '../api/client'

vi.mock('../api/client', () => ({ api: { get: vi.fn(), post: vi.fn() } }))
const metric = { eligible: 0, answered: 0, correct: 0, accuracy: null, participation: null, overall: null }
const run: Run = { run_no: 'JRN-2026-0001', title: '街角咖啡馆', icon: '☕', mode: 'learn', answered: 0, total: 12, completed: false, correct: 0, corrections: [], preview: [{ key: 'coffee', english: 'coffee', chinese: '咖啡', example: 'I like coffee.', example_zh: '我喜欢咖啡。' }], question: { index: 0, phase: 'match', phase_label: '词义配对', prompt: '为 coffee 选择中文意思', options: ['咖啡', '账单'] } }
beforeEach(() => {
  vi.clearAllMocks()
  vi.mocked(api.get).mockImplementation(async path => path.endsWith('/scenes') ? [{ scene_no: 'JSC-2026-0005', title: '街角咖啡馆', icon: '☕', audience: 'adult', level: 'starter', audience_label: '生活职场', level_label: '轻松入门', description: '点单练习' }] : { recent: [], recall: metric, transfer: metric, denominator_label: '到期学习机会' })
  vi.mocked(api.post).mockResolvedValue(run)
})
test('零样本不伪装为正确率，主题可以自由选择', async () => {
  render(<JourneyPage />)
  await screen.findByRole('button', { name: '开始探索 →' })
  expect(screen.getAllByText('暂无样本')).toHaveLength(2)
  fireEvent.click(screen.getByRole('button', { name: /童趣探索/ }))
  expect(screen.queryByRole('button', { name: '开始探索 →' })).not.toBeInTheDocument()
  expect(percent(null)).toBe('暂无样本')
  expect(percent(0)).toBe('0%')
})
test('词卡到答题、反馈、独立回忆无提示，提交后锁定首答', async () => {
  render(<JourneyPage />)
  fireEvent.click(await screen.findByRole('button', { name: '开始探索 →' }))
  await screen.findByText('先认识，再出发')
  fireEvent.click(screen.getByRole('button', { name: '准备好了，开始挑战 →' }))
  fireEvent.click(screen.getByRole('button', { name: '账单' }))
  const next = { ...run, answered: 1, preview: [], question: { index: 1, phase: 'recall', phase_label: '独立回忆', prompt: '请写出“咖啡”的英文' } }
  vi.mocked(api.post).mockResolvedValue({ correct: false, expected: '咖啡', run: next })
  fireEvent.click(screen.getByRole('button', { name: '确认我的答案 →' }))
  await screen.findByText('还差一点，记住这次相遇')
  expect(api.post).toHaveBeenLastCalledWith('/api/journey/runs/JRN-2026-0001/answers', { index: 0, answer: '账单' })
  fireEvent.click(screen.getByRole('button', { name: '下一步 →' }))
  expect(screen.getByLabelText('不看提示，试着回忆英文单词')).toHaveValue('')
  expect(screen.queryByText('I like coffee.')).not.toBeInTheDocument()
  expect(screen.getByRole('button', { name: '确认我的答案 →' })).toBeDisabled()
})
test('网络错误保留输入且可以重试提交', async () => {
  render(<JourneyPage />)
  vi.mocked(api.post).mockResolvedValue({ ...run, preview: [], question: { index: 0, phase: 'recall', phase_label: '独立回忆', prompt: '请写出“咖啡”的英文' } })
  fireEvent.click(await screen.findByRole('button', { name: '开始探索 →' }))
  const input = await screen.findByLabelText('不看提示，试着回忆英文单词')
  fireEvent.change(input, { target: { value: 'coffee' } })
  vi.mocked(api.post).mockRejectedValue(new Error('网络暂不可用'))
  fireEvent.click(screen.getByRole('button', { name: '确认我的答案 →' }))
  await screen.findByRole('alert')
  expect(input).toHaveValue('coffee')
  await waitFor(() => expect(screen.getByRole('button', { name: '确认我的答案 →' })).toBeEnabled())
})

test('AI旅伴可以切换，并在答题阶段给出不泄露答案的提示', async () => {
  render(<JourneyPage />)
  await screen.findByRole('button', { name: '开始探索 →' })
  fireEvent.click(screen.getByRole('button', { name: '选择小狐作为AI旅伴' }))
  fireEvent.click(screen.getByRole('button', { name: /知知/ }))
  expect(screen.getByText('AI旅伴 · 知知')).toBeInTheDocument()
  fireEvent.click(screen.getByRole('button', { name: '开始探索 →' }))
  await screen.findByText('先认识，再出发')
  fireEvent.click(screen.getByRole('button', { name: '让知知给提示' }))
  expect(screen.getByText('先读懂意思和例句，准备好后我会陪你进入挑战。')).toBeInTheDocument()
})
