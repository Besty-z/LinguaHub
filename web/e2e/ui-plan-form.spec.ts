import { expect, test } from '@playwright/test'

test('计划表单使用基础 UI 组件并完成校验与创建', async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem('linguahub:session', JSON.stringify({ account: 'student@demo.local', role: '学生' })))
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto('/plans/new')
  await expect(page.getByRole('heading', { name: '创建学习计划' })).toBeVisible()
  await page.screenshot({ path: 'e2e/screenshots/17-plan-form-mobile.png', fullPage: true })

  await page.getByLabel('当前英语起点').fill('')
  await page.getByRole('button', { name: '保存计划' }).click()
  await expect(page.getByRole('alert')).toHaveText('此项为必填')

  await page.getByRole('button', { name: '雅思' }).click()
  await page.getByLabel('当前英语起点').fill('雅思 5.5')
  await page.getByRole('spinbutton', { name: /目标分数/ }).fill('6.5')
  await page.getByRole('button', { name: '保存计划' }).click()

  await expect(page).toHaveURL(/\/plans\/PLN-\d{4}-\d{4}/)
  await expect(page.getByText('雅思 5.5')).toBeVisible()
})
