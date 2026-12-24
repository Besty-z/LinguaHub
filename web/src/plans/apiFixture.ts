import type {
  ActivityInput,
  ActivityPatch,
  Overview,
  Plan,
  PlanInput,
  SkillProgress,
  TodayTask,
  TrimSummary,
} from './types'
import { planStorageKey, nextPlanNo } from './planNo'
import { SKILL_TYPES } from './mapper'
import { buildWeekSchedule } from './schedule'
import { guideTask } from './taskGuide'
import type { PlanApi } from './api'

function readPlans(): Plan[] {
  try {
    const raw = localStorage.getItem(planStorageKey())
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writePlans(plans: Plan[]): void {
  localStorage.setItem(planStorageKey(), JSON.stringify(plans))
}

function addDays(iso: string, days: number): string {
  const date = new Date(iso)
  date.setDate(date.getDate() + days)
  return date.toISOString().slice(0, 10)
}

function todayKey(): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

// 离线模式下把“已完成”记在本机，刷新后仍保留
function doneKey(planNo: string): string {
  return `${planStorageKey()}:done:${planNo}`
}

function readDone(planNo: string): string[] {
  try {
    const raw = localStorage.getItem(doneKey(planNo))
    const parsed = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writeDone(planNo: string, ids: string[]): void {
  localStorage.setItem(doneKey(planNo), JSON.stringify(ids))
}

// 离线模式下自定义/修改/删除的学习内容
interface ActivityOverride {
  custom: TodayTask[]
  removed: string[]
  patches: Record<string, Partial<TodayTask>>
}

function overrideKey(planNo: string): string {
  return `${planStorageKey()}:acts:${planNo}`
}

function readOverride(planNo: string): ActivityOverride {
  try {
    const raw = localStorage.getItem(overrideKey(planNo))
    const parsed = raw ? JSON.parse(raw) : null
    if (!parsed || typeof parsed !== 'object') {
      return { custom: [], removed: [], patches: {} }
    }
    return {
      custom: Array.isArray(parsed.custom) ? parsed.custom : [],
      removed: Array.isArray(parsed.removed) ? parsed.removed : [],
      patches: parsed.patches ?? {},
    }
  } catch {
    return { custom: [], removed: [], patches: {} }
  }
}

function writeOverride(planNo: string, data: ActivityOverride): void {
  localStorage.setItem(overrideKey(planNo), JSON.stringify(data))
}

function applyPatch(task: TodayTask, patch: ActivityPatch): TodayTask {
  const next: TodayTask = { ...task }
  if (patch.title !== undefined) next.title = patch.title
  if (patch.skill !== undefined) next.skill = patch.skill
  if (patch.scheduledDate !== undefined) next.scheduledDate = patch.scheduledDate
  if (patch.reason !== undefined) next.skipReason = patch.reason
  if (patch.status !== undefined) {
    next.status = patch.status
    next.done = patch.status === 'completed' ? true : task.done
    next.completionSource = patch.status === 'completed' ? 'manual' : null
    if (patch.status === 'completed') next.achieved = false
  }
  return next
}

function fixtureActivities(plan: Plan): TodayTask[] {
  const finished = readDone(plan.planNo)
  return buildWeekSchedule(plan).flatMap((week) =>
    week.tasks.map((title, index) => {
      const id = `W${week.week}-${index + 1}`
      return guideTask(
        { id, title, skill: week.focus, done: finished.includes(id) },
        plan.exam,
        {
          week: week.week,
          scheduledDate: addDays(plan.createdAt, (week.week - 1) * 7 + index),
        },
      )
    }),
  )
}

export function overviewFrom(plans: Plan[]): Overview {
  const currentPlan = plans.find((p) => p.status === 'Active') ?? plans[0] ?? null

  let skillProgress: SkillProgress[] = []
  let reviewCount = 0
  let todayTasks: TodayTask[] = []
  let nextTask: TodayTask | null = null

  if (currentPlan) {
    skillProgress = SKILL_TYPES.map((skill, i) => ({
      skill,
      percent: Math.min(100, 15 + i * 12),
    }))
    reviewCount = 24
    const finished = readDone(currentPlan.planNo)
    todayTasks = [
      guideTask(
        { id: 't1', title: '精听 2 篇真题听力', skill: 'LISTENING', done: finished.includes('t1') },
        currentPlan.exam,
        { scheduledDate: todayKey() },
      ),
      guideTask(
        { id: 't2', title: '精读 1 篇长文章', skill: 'READING', done: finished.includes('t2') },
        currentPlan.exam,
        { scheduledDate: todayKey() },
      ),
      guideTask(
        { id: 't3', title: '学习 40 个新词', skill: 'VOCABULARY', done: true },
        currentPlan.exam,
        { scheduledDate: todayKey(), started: true },
      ),
    ]
    nextTask = todayTasks.find((task) => !task.done) ?? todayTasks[0] ?? null
  } else {
    skillProgress = SKILL_TYPES.map((skill) => ({ skill, percent: 0 }))
    reviewCount = 0
    todayTasks = []
  }

  return { currentPlan, todayTasks, overdueTasks: [], nextTask, skillProgress, reviewCount }
}

export function createFixtureApi(): PlanApi {
  return {
    async list(): Promise<Plan[]> {
      return readPlans()
    },

    async get(planNo: string): Promise<Plan | null> {
      const plans = readPlans()
      return plans.find((p) => p.planNo === planNo) ?? null
    },

    async create(input: PlanInput): Promise<Plan> {
      const plans = readPlans()
      const planNo = nextPlanNo(plans)
      const plan: Plan = {
        ...input,
        planNo,
        status: 'Active',
        createdAt: new Date().toISOString(),
      }
      plans.push(plan)
      writePlans(plans)
      return plan
    },

    async update(planNo: string, patch: Partial<PlanInput>): Promise<Plan | null> {
      const plans = readPlans()
      const idx = plans.findIndex((p) => p.planNo === planNo)
      if (idx === -1) return null
      const updated: Plan = { ...plans[idx], ...patch }
      plans[idx] = updated
      writePlans(plans)
      return updated
    },

    async remove(planNo: string): Promise<void> {
      const plans = readPlans().filter((plan) => plan.planNo !== planNo)
      writePlans(plans)
      localStorage.removeItem(doneKey(planNo))
      localStorage.removeItem(overrideKey(planNo))
    },

    async overview(): Promise<Overview> {
      return overviewFrom(readPlans())
    },

    async activities(planNo: string): Promise<TodayTask[]> {
      const plan = readPlans().find((p) => p.planNo === planNo)
      if (!plan) return []
      const override = readOverride(planNo)
      const base = fixtureActivities(plan)
        .filter((task) => !override.removed.includes(task.id))
        .map((task) => (override.patches[task.id] ? { ...task, ...override.patches[task.id] } : task))
      return [...base, ...override.custom]
    },

    async completeActivity(planNo: string, activityNo: string): Promise<void> {
      const finished = readDone(planNo)
      if (!finished.includes(activityNo)) writeDone(planNo, [...finished, activityNo])
    },

    async updateActivity(
      planNo: string,
      activityNo: string,
      patch: ActivityPatch,
    ): Promise<TodayTask> {
      if (patch.status === 'completed') {
        const finished = readDone(planNo)
        if (!finished.includes(activityNo)) writeDone(planNo, [...finished, activityNo])
      }
      const plan = readPlans().find((item) => item.planNo === planNo)
      const override = readOverride(planNo)
      const customIndex = override.custom.findIndex((item) => item.id === activityNo)
      if (customIndex >= 0) {
        override.custom[customIndex] = applyPatch(override.custom[customIndex], patch)
      } else if (Object.keys(patch).length > 0) {
        const baseTask = plan
          ? fixtureActivities(plan).find((item) => item.id === activityNo)
          : undefined
        const current = {
          ...(baseTask ?? { id: activityNo, title: '计划任务', skill: 'READING' as const, done: false }),
          ...override.patches[activityNo],
        }
        override.patches[activityNo] = applyPatch(current, patch)
      }
      writeOverride(planNo, override)

      const merged: TodayTask[] = plan
        ? [
            ...fixtureActivities(plan)
              .filter((task) => !override.removed.includes(task.id))
              .map((task) =>
                override.patches[task.id] ? { ...task, ...override.patches[task.id] } : task,
              ),
            ...override.custom,
          ]
        : override.custom
      return (
        merged.find((item) => item.id === activityNo) ?? {
          id: activityNo,
          title: '计划任务',
          skill: 'READING' as const,
          done: patch.status === 'completed',
          status: patch.status ?? 'pending',
          scheduledDate: patch.scheduledDate ?? null,
        }
      )
    },

    async createActivity(planNo: string, input: ActivityInput): Promise<TodayTask> {
      const plan = readPlans().find((item) => item.planNo === planNo)
      const override = readOverride(planNo)
      const task = guideTask(
        {
          id: `C-${Date.now()}`,
          title: input.title.trim(),
          skill: input.skill,
          done: false,
        },
        plan?.exam ?? 'CET4',
        { scheduledDate: input.scheduledDate ?? todayKey() },
      )
      override.custom.push(task)
      writeOverride(planNo, override)
      return task
    },

    async removeActivity(planNo: string, activityNo: string): Promise<void> {
      const override = readOverride(planNo)
      override.custom = override.custom.filter((item) => item.id !== activityNo)
      if (!override.removed.includes(activityNo)) override.removed.push(activityNo)
      delete override.patches[activityNo]
      writeOverride(planNo, override)
    },

    async trimToday(_planNo: string, minutes: number): Promise<TrimSummary> {
      // 离线演示：保留第一项，其余记为顺延，不真正持久化
      return { minutes, kept: 1, postponed: 2, skipped: 0, keptIds: [] }
    },
  }
}
