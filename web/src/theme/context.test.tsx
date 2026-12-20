import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, test } from 'vitest'
import { ThemeProvider, useTheme } from './context'

function Harness() {
  const { theme, toggleTheme } = useTheme()
  return <button onClick={toggleTheme}>{theme}</button>
}

describe('全局主题偏好', () => {
  afterEach(() => { localStorage.clear(); delete document.documentElement.dataset.theme })

  test('默认浅色并支持切换和持久化', async () => {
    render(<ThemeProvider><Harness /></ThemeProvider>)
    expect(screen.getByRole('button')).toHaveTextContent('light')
    fireEvent.click(screen.getByRole('button'))
    expect(screen.getByRole('button')).toHaveTextContent('dark')
    await waitFor(() => expect(localStorage.getItem('linguahub:theme')).toBe('dark'))
    expect(document.documentElement).toHaveAttribute('data-theme', 'dark')
  })

  test('恢复之前保存的夜间偏好', async () => {
    localStorage.setItem('linguahub:theme', 'dark')
    render(<ThemeProvider><Harness /></ThemeProvider>)
    expect(screen.getByRole('button')).toHaveTextContent('dark')
    await waitFor(() => expect(document.documentElement).toHaveAttribute('data-theme', 'dark'))
  })
})
