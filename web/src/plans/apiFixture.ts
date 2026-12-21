import type { Overview, Plan, PlanInput, SkillProgress, TodayTask } from './types'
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

function fixtureActivities(plan: Plan): TodayTask[] {
  return buildWeekSchedule(plan).flatMap((week) =>
    week.tasks.map((title, index) =>
      guideTask(
        { id: `W${week.week}-${index + 1}`, title, skill: week.focus, done: false },
        plan.exam,
        {
          week: week.week,
          scheduledDate: addDays(plan.createdAt, (week.week - 1) * 7 + index),
        },
      ),
    ),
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
    todayTasks = [
      guideTask(
        { id: 't1', title: '精听 2 篇真题听力', skill: 'LISTENING', done: false },
        currentPlan.exam,
        { scheduledDate: todayKey() },
      ),
      guideTask(
        { id: 't2', title: '精读 1 篇长文章', skill: 'READING', done: false },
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

  return { currentPlan, todayTasks, nextTask, skillProgress, reviewCount }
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

    async overview(): Promise<Overview> {
      return overviewFrom(readPlans())
    },

    async activities(planNo: string): Promise<TodayTask[]> {
      const plan = readPlans().find((p) => p.planNo === planNo)
      return plan ? fixtureActivities(plan) : []
    },
  }
}
