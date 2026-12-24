import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getPlanApi } from './api'
import type { Overview, Plan, PlanInput, TodayTask, TrimSummary } from './types'

interface PlanContextValue {
  overview: Overview | null
  loading: boolean
  refresh: () => Promise<void>
  createPlan: (input: PlanInput) => Promise<Plan>
  updatePlan: (planNo: string, patch: Partial<PlanInput>) => Promise<Plan | null>
  /** 删除计划及其排期 */
  deletePlan: (planNo: string) => Promise<void>
  completeTask: (task: TodayTask) => Promise<void>
  /** 跳过任务并记录原因 */
  skipTask: (task: TodayTask, reason: string) => Promise<void>
  /** 把逾期任务顺延到今天 */
  postponeTask: (task: TodayTask) => Promise<void>
  /** 今天只有几分钟：保留最重要项，其余顺延 */
  trimToday: (minutes: number) => Promise<TrimSummary>
}

function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

const PlanContext = createContext<PlanContextValue | null>(null)

export function PlanProvider({ children }: { children: ReactNode }) {
  const api = useMemo(() => getPlanApi(), [])
  const [overview, setOverview] = useState<Overview | null>(null)
  const [loading, setLoading] = useState(false)

  const refresh = useCallback(async () => {
    setLoading(true)
    try {
      const o = await api.overview()
      setOverview(o)
    } finally {
      setLoading(false)
    }
  }, [api])

  const createPlan = useCallback(
    async (input: PlanInput): Promise<Plan> => {
      const plan = await api.create(input)
      await refresh()
      return plan
    },
    [api, refresh],
  )

  const updatePlan = useCallback(
    async (planNo: string, patch: Partial<PlanInput>): Promise<Plan | null> => {
      const plan = await api.update(planNo, patch)
      await refresh()
      return plan
    },
    [api, refresh],
  )

  const deletePlan = useCallback(
    async (planNo: string): Promise<void> => {
      await api.remove(planNo)
      await refresh()
    },
    [api, refresh],
  )

  const completeTask = useCallback(
    async (task: TodayTask): Promise<void> => {
      const planNo = overview?.currentPlan?.planNo
      if (!planNo) return
      await api.completeActivity(planNo, task.id)
      await refresh()
    },
    [api, overview, refresh],
  )

  const skipTask = useCallback(
    async (task: TodayTask, reason: string): Promise<void> => {
      const planNo = overview?.currentPlan?.planNo
      if (!planNo) return
      await api.updateActivity(planNo, task.id, {
        status: 'skipped',
        reason: reason.trim() || '未填写原因',
      })
      await refresh()
    },
    [api, overview, refresh],
  )

  const postponeTask = useCallback(
    async (task: TodayTask): Promise<void> => {
      const planNo = overview?.currentPlan?.planNo
      if (!planNo) return
      await api.updateActivity(planNo, task.id, { scheduledDate: todayIso() })
      await refresh()
    },
    [api, overview, refresh],
  )

  const trimToday = useCallback(
    async (minutes: number): Promise<TrimSummary> => {
      const planNo = overview?.currentPlan?.planNo
      if (!planNo) {
        return { minutes, kept: 0, postponed: 0, skipped: 0, keptIds: [] }
      }
      const summary = await api.trimToday(planNo, minutes)
      await refresh()
      return summary
    },
    [api, overview, refresh],
  )

  useEffect(() => {
    refresh()
  }, [refresh])

  const value: PlanContextValue = useMemo(
    () => ({
      overview,
      loading,
      refresh,
      createPlan,
      updatePlan,
      deletePlan,
      completeTask,
      skipTask,
      postponeTask,
      trimToday,
    }),
    [
      overview,
      loading,
      refresh,
      createPlan,
      updatePlan,
      deletePlan,
      completeTask,
      skipTask,
      postponeTask,
      trimToday,
    ],
  )

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>
}

export function usePlanContext(): PlanContextValue {
  const ctx = useContext(PlanContext)
  if (!ctx) throw new Error('usePlanContext must be used within PlanProvider')
  return ctx
}
