import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { getPlanApi } from './api'
import type { Overview, Plan, PlanInput, TodayTask } from './types'

interface PlanContextValue {
  overview: Overview | null
  loading: boolean
  refresh: () => Promise<void>
  createPlan: (input: PlanInput) => Promise<Plan>
  updatePlan: (planNo: string, patch: Partial<PlanInput>) => Promise<Plan | null>
  completeTask: (task: TodayTask) => Promise<void>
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

  const completeTask = useCallback(
    async (task: TodayTask): Promise<void> => {
      const planNo = overview?.currentPlan?.planNo
      if (!planNo) return
      await api.completeActivity(planNo, task.id)
      await refresh()
    },
    [api, overview, refresh],
  )

  useEffect(() => {
    refresh()
  }, [refresh])

  const value: PlanContextValue = useMemo(
    () => ({ overview, loading, refresh, createPlan, updatePlan, completeTask }),
    [overview, loading, refresh, createPlan, updatePlan, completeTask],
  )

  return <PlanContext.Provider value={value}>{children}</PlanContext.Provider>
}

export function usePlanContext(): PlanContextValue {
  const ctx = useContext(PlanContext)
  if (!ctx) throw new Error('usePlanContext must be used within PlanProvider')
  return ctx
}
