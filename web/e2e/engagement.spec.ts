import { expect, test } from '@playwright/test'

test('排行榜与自律：今日打卡后显示连续天数和个人排名', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linguahub:session', JSON.stringify({ account: 'demo', role: '学生' })))
  await page.goto('/leaderboard')
  await expect(page.getByRole('heading', { name: '排行榜与自律' })).toBeVisible()
  await expect(page.getByText('当前连续', { exact: true }).first()).toBeVisible()
  const checkIn = page.getByRole('button', { name: /今日打卡/ })
  if (await checkIn.isEnabled()) await checkIn.click()
  await expect(page.getByRole('button', { name: '今日已打卡' })).toBeVisible()
  await expect(page.getByText('林小满')).toBeVisible()
  await expect(page.getByText(/我的排名：第 1 名/)).toBeVisible()
  await page.screenshot({ path: 'e2e/screenshots/19-leaderboard-streak.png', fullPage: true })
})
