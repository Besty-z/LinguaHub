import { beforeEach, describe, expect, test } from 'vitest'
import { createFixtureApi } from '../apiFixture'
import { PLAN_NO_STORAGE_KEY } from '../planNo'

describe('Fixture PlanApi', () => {
  beforeEach(() => {
    localStorage.clear()
  })

  const api = createFixtureApi()

  test('create 返回的 planNo 格式、status、createdAt', async () => {
    const plan = await api.create({
      exam: 'CET4',
      startLevel: 'CET-4 450',
      targetScore: 550,
      weeks: 12,
      dailyMinutes: 60,
    })
    expect(plan.planNo).toMatch(/^PLN-\d{4}-\d{4}$/)
    expect(plan.status).toBe('Active')
    expect(new Date(plan.createdAt).toISOString()).toBe(plan.createdAt)
  })

  test('create 两个计划，list 返回 2 个，序号 +1', async () => {
    const a = await api.create({
      exam: 'CET4',
      startLevel: '450',
      targetScore: 550,
      weeks: 12,
      dailyMinutes: 60,
    })
    const b = await api.create({
      exam: 'IELTS',
      startLevel: '5.5',
      targetScore: 6.5,
      weeks: 10,
      dailyMinutes: 90,
    })
    const list = await api.list()
    expect(list).toHaveLength(2)
    expect(list[0].planNo).toBe(a.planNo)
    expect(list[1].planNo).toBe(b.planNo)
    // 序号递增（去掉 PLN-YYYY- 前缀后数字 +1）
    const [, , seqA] = a.planNo.split('-')
    const [, , seqB] = b.planNo.split('-')
    expect(parseInt(seqB, 10)).toBe(parseInt(seqA, 10) + 1)
  })

  test('get(planNo) 返回计划；get(不存在) -> null', async () => {
    const plan = await api.create({
      exam: 'CET4',
      startLevel: '450',
      targetScore: 550,
      weeks: 12,
      dailyMinutes: 60,
    })
    const found = await api.get(plan.planNo)
    expect(found).not.toBeNull()
    expect(found?.planNo).toBe(plan.planNo)

    const missing = await api.get('PLN-2099-0001')
    expect(missing).toBeNull()
  })

  test('update 修改成功，其他字段保留', async () => {
    const plan = await api.create({
      exam: 'IELTS',
      startLevel: '5.5',
      targetScore: 6.5,
      weeks: 10,
      dailyMinutes: 60,
    })
    const updated = await api.update(plan.planNo, { targetScore: 7 })
    expect(updated).not.toBeNull()
    expect(updated?.targetScore).toBe(7)
    // 其他字段保留
    expect(updated?.exam).toBe('IELTS')
    expect(updated?.startLevel).toBe('5.5')
    expect(updated?.weeks).toBe(10)
    expect(updated?.dailyMinutes).toBe(60)
  })

  test('update 不存在的 planNo -> null', async () => {
    const result = await api.update('PLN-2099-0001', { targetScore: 7 })
    expect(result).toBeNull()
  })

  test('overview：无 plan 时 currentPlan=null，skillProgress 全 0，reviewCount=0', async () => {
    const overview = await api.overview()
    expect(overview.currentPlan).toBeNull()
    expect(overview.skillProgress.every((sp) => sp.percent === 0)).toBe(true)
    expect(overview.reviewCount).toBe(0)
  })

  test('overview：有 plan 时 currentPlan 非空、skillProgress 非全 0', async () => {
    await api.create({
      exam: 'CET6',
      startLevel: '500',
      targetScore: 580,
      weeks: 16,
      dailyMinutes: 90,
    })
    const overview = await api.overview()
    expect(overview.currentPlan).not.toBeNull()
    expect(overview.skillProgress.some((sp) => sp.percent > 0)).toBe(true)
    expect(overview.reviewCount).toBeGreaterThan(0)
    // 首页要能直接回答“现在该做什么”
    expect(overview.nextTask).not.toBeNull()
    expect(overview.nextTask?.minutes).toBeGreaterThan(0)
    expect(overview.nextTask?.href).toMatch(/^\/(practice|vocabulary)\//)
    expect(overview.nextTask?.actionLabel).toBe('开始学习')
  })

  test('activities：按周返回可执行任务，字段齐全', async () => {    const plan = await api.create({
      exam: 'CET6',
      startLevel: '500',
      targetScore: 580,
      weeks: 2,
      dailyMinutes: 60,
    })
    const items = await api.activities(plan.planNo)
    expect(items.length).toBe(6)
    expect(items[0].week).toBe(1)
    expect(items[0].focus).toBeTruthy()
    expect(items[0].completion).toBeTruthy()
    expect(items[0].reason).toBeTruthy()
    expect(items[0].href).toContain('track=CET6')
    expect(await api.activities('PLN-2099-0001')).toEqual([])
  })

  test('completeActivity：标记完成后任务变已完成，第二天刷新仍保留', async () => {
    const plan = await api.create({
      exam: 'CET6',
      startLevel: '500',
      targetScore: 580,
      weeks: 1,
      dailyMinutes: 60,
    })
    const before = await api.activities(plan.planNo)
    expect(before[0].done).toBe(false)

    await api.completeActivity(plan.planNo, before[0].id)

    const after = await api.activities(plan.planNo)
    expect(after.find((item) => item.id === before[0].id)?.done).toBe(true)
    expect(after.filter((item) => item.done)).toHaveLength(1)
  })

  test('fixture：可以自定义、修改、删除学习内容', async () => {
    const plan = await api.create({
      exam: 'CET6',
      startLevel: '500',
      targetScore: 580,
      weeks: 1,
      dailyMinutes: 60,
    })
    const created = await api.createActivity(plan.planNo, {
      title: '背 30 个六级高频词',
      skill: 'VOCABULARY',
      scheduledDate: '2026-12-24',
    })
    expect(created.title).toBe('背 30 个六级高频词')
    const listed = await api.activities(plan.planNo)
    expect(listed.some((item) => item.id === created.id)).toBe(true)

    const updated = await api.updateActivity(plan.planNo, created.id, {
      title: '背 20 个六级高频词',
      skill: 'READING',
    })
    expect(updated.title).toBe('背 20 个六级高频词')
    expect(updated.skill).toBe('READING')

    const systemTask = listed.find((item) => item.id !== created.id)!
    const editedSystem = await api.updateActivity(plan.planNo, systemTask.id, {
      title: '我的听力练习',
    })
    expect(editedSystem.title).toBe('我的听力练习')

    await api.removeActivity(plan.planNo, systemTask.id)
    expect((await api.activities(plan.planNo)).some((item) => item.id === systemTask.id)).toBe(
      false,
    )
  })

  test('同一浏览器不同登录账号的计划互相隔离', async () => {
    const setAccount = (account: string, learnerNo: string) => {
      localStorage.setItem('linguahub:session', JSON.stringify({ account, learnerNo }))
    }
    setAccount('alice@example.com', 'LRN-2026-0001')
    const alicePlan = await api.create({
      exam: 'CET4', startLevel: '420', targetScore: 550, weeks: 12, dailyMinutes: 45,
    })

    setAccount('bob@example.com', 'LRN-2026-0002')
    expect(await api.list()).toEqual([])
    const bobPlan = await api.create({
      exam: 'IELTS', startLevel: '5.0', targetScore: 6.5, weeks: 10, dailyMinutes: 60,
    })
    expect(await api.list()).toEqual([bobPlan])

    setAccount('alice@example.com', 'LRN-2026-0001')
    expect(await api.list()).toEqual([alicePlan])
    expect(localStorage.getItem(PLAN_NO_STORAGE_KEY)).toBeNull()
  })
})
