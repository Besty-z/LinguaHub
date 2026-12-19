import type { Overview, Plan, PlanInput, SkillProgress, TodayTask } from './types'
import { PLAN_NO_STORAGE_KEY, nextPlanNo } from './planNo'
import { SKILL_TYPES } from './mapper'
import type { PlanApi } from './api'

function readPlans(): Plan[] {
  try {
    const raw = localStorage.getItem(PLAN_NO_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : []
  } catch {
    return []
  }
}

function writePlans(plans: Plan[]): void {
  localStorage.setItem(PLAN_NO_STORAGE_KEY, JSON.stringify(plans))
}

export function overviewFrom(plans: Plan[]): Overview {
  const currentPlan = plans.find((p) => p.status === 'Active') ?? plans[0] ?? null

  let skillProgress: SkillProgress[] = []
  let reviewCount = 0
  let todayTasks: TodayTask[] = []

  if (currentPlan) {
    skillProgress = SKILL_TYPES.map((skill, i) => ({
      skill,
      percent: Math.min(100, 15 + i * 12),
    }))
    reviewCount = 24
    todayTasks = [
      { id: 't1', title: '精听 2 篇真题听力', skill: 'LISTENING', done: false },
      { id: 't2', title: '精读 1 篇长文章', skill: 'READING', done: false },
      { id: 't3', title: '学习 40 个新词', skill: 'VOCABULARY', done: true },
    ]
  } else {
    skillProgress = SKILL_TYPES.map((skill) => ({ skill, percent: 0 }))
    reviewCount = 0
    todayTasks = []
  }

  return { currentPlan, todayTasks, skillProgress, reviewCount }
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
  }
}
