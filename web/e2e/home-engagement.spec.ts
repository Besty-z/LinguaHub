import { expect, test } from '@playwright/test'

test('首页右下角显示连续自律天数与排行榜，并可进入完整榜单', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('linguahub:session', JSON.stringify({ account: 'demo', role: '学生' }))
  })
  const summary = {
    learner_no: 'LRN-2026-0001', display_name: '演示学生', current_streak: 4,
    longest_streak: 7, total_days: 12, total_minutes: 360, points: 120,
    checked_in_today: true, last_study_date: '2026-12-20',
  }
  const leaderboard = {
    period: 'all_time', period_label: '累计学习', my_rank: 2,
    notice: '排行榜按当前连续天数、累计学习天数和积分排序。',
    entries: [
      { ...summary, learner_no: 'LRN-2026-0008', display_name: '林同学', current_streak: 6, rank: 1, is_me: false },
      { ...summary, rank: 2, is_me: true },
      { ...summary, learner_no: 'LRN-2026-0010', display_name: '陈同学', current_streak: 2, rank: 3, is_me: false },
    ],
  }
  await page.route('**/api/engagement/leaderboard**', (route) => route.fulfill({ json: leaderboard }))
  await page.route('**/api/engagement', (route) => route.fulfill({ json: summary }))

  await page.setViewportSize({ width: 1440, height: 900 })
  await page.goto('/')
  const widget = page.getByTestId('home-engagement-widget')
  await expect(widget).toContainText('自律天数')
  await expect(widget).toContainText('连续天')
  await expect(widget).toContainText('第 2')
  await expect(widget).toContainText('林同学')
  const desktopBox = await widget.boundingBox()
  const vocabularyBox = await page.getByRole('link', { name: '生词复习' }).boundingBox()
  expect(desktopBox).not.toBeNull()
  expect(vocabularyBox).not.toBeNull()
  expect(desktopBox!.x + desktopBox!.width).toBeGreaterThan(1350)
  expect(Math.abs(desktopBox!.y - vocabularyBox!.y)).toBeLessThanOrEqual(2)
  await page.screenshot({ path: 'e2e/screenshots/22-home-streak-leaderboard.png', fullPage: true })

  await page.setViewportSize({ width: 390, height: 844 })
  const mobileBox = await widget.boundingBox()
  expect(mobileBox).not.toBeNull()
  expect(mobileBox!.x).toBeGreaterThanOrEqual(0)
  expect(mobileBox!.x + mobileBox!.width).toBeLessThanOrEqual(390)
  expect(mobileBox!.width).toBeLessThanOrEqual(180)
  await page.screenshot({ path: 'e2e/screenshots/22-home-streak-leaderboard-mobile.png', fullPage: true })

  await page.getByRole('link', { name: '查看完整排行榜' }).click()
  await expect(page.getByRole('heading', { name: '排行榜与自律' })).toBeVisible()
})

test('自律接口不可用时显示中文恢复提示', async ({ page }) => {
  await page.addInitScript(() => {
    localStorage.setItem('linguahub:session', JSON.stringify({ account: 'demo', role: '学生' }))
  })
  await page.route('**/api/engagement**', (route) => route.abort())
  await page.goto('/')
  await expect(page.getByRole('alert')).toHaveText('暂时无法加载自律数据，请稍后重试。')
})
