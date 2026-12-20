import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, test } from 'vitest'
import { PasswordField } from './PasswordField'

describe('PasswordField', () => {
  test('默认隐藏密码，并可显示后再隐藏且保留输入', () => {
    render(
      <PasswordField
        id="password"
        label="确认密码"
        value="secret-123"
        onChange={() => undefined}
        autoComplete="new-password"
      />,
    )

    const input = screen.getByLabelText('确认密码')
    expect(input).toHaveAttribute('type', 'password')
    fireEvent.click(screen.getByRole('button', { name: '显示密码：确认密码' }))
    expect(input).toHaveAttribute('type', 'text')
    expect(input).toHaveValue('secret-123')
    expect(screen.getByRole('button', { name: '隐藏密码：确认密码' })).toHaveAttribute('aria-pressed', 'true')
    fireEvent.click(screen.getByRole('button', { name: '隐藏密码：确认密码' }))
    expect(input).toHaveAttribute('type', 'password')
  })
})
