import { expect, test } from '@playwright/test'
import { execFileSync } from 'node:child_process'
import path from 'node:path'
import { getE2EDatabaseUrl } from './database'

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linguahub:session', JSON.stringify({ account: 'student@demo.local', role: '学生' })))
})

test('情境闯关：真实API、错答、组句、无提示、完成与刷新续学', async ({ page }) => {
  await page.goto('/journey')
  await expect(page.getByRole('heading', { name: /每一个词/ })).toBeVisible()
  await page.getByRole('button', { name: /童趣探索/ }).click()
  await expect(page.getByRole('heading', { name: '森林野餐会' })).toBeVisible()
  await page.getByRole('button', { name: '进阶表达', exact: true }).click()
  await expect(page.getByRole('heading', { name: '自然观察站' })).toBeVisible()
  await page.getByRole('button', { name: /生活职场/ }).click()
  await page.getByRole('button', { name: '轻松入门', exact: true }).click()
  await page.screenshot({ path: 'e2e/screenshots/30-journey-desktop.png', fullPage: true })
  await page.getByRole('button', { name: '开始探索 →' }).click()
  await expect(page.getByRole('heading', { name: '先认识，再出发' })).toBeVisible()
  await page.getByRole('button', { name: '准备好了，开始挑战 →' }).click()
  const match = ['账单', '小的', '账单']
  const sentences = ['I like coffee.', 'This cup is small.', 'Here is the bill.']
  const recall = ['coffee', 'small', 'bill']
  const transfer = ['A coffee, please.', "I'd like a small cup.", 'Can I have the bill?']
  for (let i = 0; i < 12; i++) {
    if (i < 3) await page.getByRole('button', { name: match[i], exact: true }).click()
    else if (i < 6) {
      for (const token of sentences[i - 3].split(' ')) await page.locator('.j-tokens').getByRole('button', { name: token, exact: true }).click()
    } else {
      await expect(page.locator('.j-wordcards')).toHaveCount(0)
      await expect(page.locator('.j-tokens')).toHaveCount(0)
      await page.locator('#journey-answer').fill(i < 9 ? recall[i - 6] : transfer[i - 9])
    }
    await page.getByRole('button', { name: '确认我的答案 →' }).click()
    await expect(page.getByRole('heading', { name: i === 0 ? '还差一点，记住这次相遇' : '表达正确，继续前进！' })).toBeVisible()
    await page.getByRole('button', { name: i === 11 ? '查看本次收获 →' : '下一步 →' }).click()
  }
  await expect(page.getByText('首答正确 11 / 12。', { exact: false })).toBeVisible()
  await expect(page.getByText('学习完成后 24–48 小时，回来做无提示复习。')).toBeVisible()
  await page.screenshot({ path: 'e2e/screenshots/31-journey-result.png', fullPage: true })
  await page.getByRole('button', { name: '回到小岛，查看学习足迹' }).click()
  await expect(page.getByText('明日再见', { exact: true }).first()).toBeVisible()
  await page.getByRole('button', { name: '开始探索 →' }).click()
  await page.getByRole('button', { name: '准备好了，开始挑战 →' }).click()
  await page.getByRole('button', { name: '咖啡', exact: true }).click()
  await page.getByRole('button', { name: '确认我的答案 →' }).click()
  await page.getByRole('button', { name: '下一步 →' }).click()
  await page.reload()
  await page.getByRole('button', { name: '继续学习', exact: true }).first().click()
  await expect(page.getByText('已完成 1 / 12 步')).toBeVisible()
  await expect(page.getByRole('heading', { name: '为 small 选择中文意思' })).toBeVisible()
})

test('情境闯关：手机窄屏与夜间目录可用', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/journey')
  await expect(page.getByRole('button', { name: '开始探索 →' })).toBeVisible()
  await expect(page.locator('.journey')).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBeTruthy()
  await page.screenshot({ path: 'e2e/screenshots/32-journey-mobile.png', fullPage: true })
  await page.getByRole('button', { name: '切换到夜间模式' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.getByRole('button', { name: /校园日常/ }).click()
  await expect(page.getByRole('heading', { name: '图书馆的一天' })).toBeVisible()
  await page.screenshot({ path: 'e2e/screenshots/33-journey-night.png', fullPage: true })
})

test('情境闯关：次日无提示复习、断点续答与双维指标', async ({ page }) => {
  const python = process.env.E2E_PYTHON ?? path.resolve(process.cwd(), '../backend/.venv/Scripts/python.exe')
  const runNo = execFileSync(python, ['-m', 'app.diagnostics.journey_e2e'], {
    cwd: path.resolve(process.cwd(), '../backend'),
    env: { ...process.env, E2E_DATABASE_URL: getE2EDatabaseUrl() }, encoding: 'utf8',
  }).trim()
  expect(runNo).toMatch(/^JRN-\d{4}-\d{4,}$/)
  await page.goto('/journey')
  const history = page.locator('.j-history article').filter({ hasText: runNo })
  await history.getByRole('button', { name: '开始次日复习' }).click()
  await expect(page.getByText('次日复习 · 无提示首答')).toBeVisible()
  const answers = ['wrong', 'small', 'bill', 'A coffee, please.', "I'd like a small cup.", 'Can I have the bill?']
  for (let i = 0; i < answers.length; i++) {
    await expect(page.locator('.j-wordcards')).toHaveCount(0)
    await expect(page.locator('.j-options')).toHaveCount(0)
    await page.locator('#journey-answer').fill(answers[i])
    await page.getByRole('button', { name: '确认我的答案 →' }).click()
    await page.getByRole('button', { name: i === 5 ? '查看本次收获 →' : '下一步 →' }).click()
    if (i === 0) {
      await page.reload()
      await page.locator('.j-history article').filter({ hasText: runNo }).getByRole('button', { name: '开始次日复习' }).click()
      await expect(page.getByText('已完成 1 / 6 步')).toBeVisible()
    }
  }
  await expect(page.getByRole('heading', { name: '次日复习已记录' })).toBeVisible()
  await page.getByRole('button', { name: '回到小岛，查看学习足迹' }).click()
  const recall = page.locator('.j-metrics article').filter({ hasText: '独立回忆' })
  const transfer = page.locator('.j-metrics article').filter({ hasText: '情境运用' })
  await expect(recall.locator('strong')).toHaveText('66.7%')
  await expect(transfer.locator('strong')).toHaveText('100%')
  await page.screenshot({ path: 'e2e/screenshots/34-journey-review-metrics.png', fullPage: true })
})
