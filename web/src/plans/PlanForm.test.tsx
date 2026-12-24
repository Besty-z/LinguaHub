import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, test, vi } from 'vitest'
import PlanForm from './PlanForm'

describe('PlanForm 基础组件接入', () => {
  test('错误字段与中文标签关联，提交空起点时显示可访问错误', async () => {
    const user = userEvent.setup()
    render(<PlanForm submitLabel="保存计划" onSubmit={vi.fn()} />)

    const startLevel = screen.getByRole('textbox', { name: '当前英语起点' })
    expect(startLevel).toHaveAttribute('id', 'plan-start-level')

    await user.clear(startLevel)
    await user.click(screen.getByRole('button', { name: '保存计划' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('此项为必填')
    expect(startLevel).toHaveAttribute('aria-invalid', 'true')
    expect(startLevel).toHaveAttribute('aria-describedby', 'plan-start-level-error')
  })

  test('考试方向、输入值和提交回调保持原有计划语义', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn().mockResolvedValue(undefined)
    render(<PlanForm submitLabel="保存计划" onSubmit={onSubmit} />)

    await user.click(screen.getByRole('button', { name: '大学英语四级' }))
    await user.type(screen.getByRole('textbox', { name: '当前英语起点' }), '四级 450')
    await user.clear(screen.getByRole('spinbutton', { name: /目标分数/ }))
    await user.type(screen.getByRole('spinbutton', { name: /目标分数/ }), '550')
    await user.click(screen.getByRole('button', { name: '保存计划' }))

    expect(onSubmit).toHaveBeenCalledWith({
      exam: 'CET4',
      startLevel: '四级 450',
      targetScore: 550,
      weeks: 8,
      dailyMinutes: 60,
    })
  })

  test('浏览器不支持语音输入时给出降级提示', async () => {
    const user = userEvent.setup()
    render(<PlanForm submitLabel="保存计划" onSubmit={vi.fn()} />)

    await user.click(screen.getByRole('button', { name: '语音输入' }))

    expect(await screen.findByRole('status')).toHaveTextContent('当前浏览器不支持语音输入')
  })
})
