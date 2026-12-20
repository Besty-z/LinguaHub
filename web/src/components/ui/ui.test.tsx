import { render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { Alert } from './alert'
import { Button } from './button'
import { Input } from './input'
import { Label } from './label'
import { Skeleton } from './skeleton'

describe('基础 UI 组件', () => {
  test('Button 支持禁用和变体属性', () => {
    render(<Button variant="outline" disabled>不可提交</Button>)
    expect(screen.getByRole('button', { name: '不可提交' })).toBeDisabled()
  })

  test('Label 与 Input 通过 id 关联并保留原生类型', () => {
    render(<><Label htmlFor="score">目标分数</Label><Input id="score" type="number" /></>)
    expect(screen.getByLabelText('目标分数')).toHaveAttribute('type', 'number')
  })

  test('Alert 暴露警告语义，Skeleton 不进入可访问树', () => {
    render(<><Alert variant="destructive">提交失败</Alert><Skeleton data-testid="loading-placeholder" /></>)
    expect(screen.getByRole('alert')).toHaveTextContent('提交失败')
    expect(screen.getByTestId('loading-placeholder')).toHaveAttribute('aria-hidden', 'true')
  })
})
