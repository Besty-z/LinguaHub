import type { Overview, Plan, PlanInput } from './types'
import type { PlanApi } from './api'

export function createHttpApi(baseUrl: string): PlanApi {
  const url = (p: string) => `${baseUrl.replace(/\/+$/, '')}${p}`

  async function parseBody<T>(res: Response): Promise<T> {
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as T
  }

  return {
    async list(): Promise<Plan[]> {
      const res = await fetch(url('/api/plans'))
      return parseBody<Plan[]>(res)
    },

    async get(planNo: string): Promise<Plan | null> {
      const res = await fetch(url(`/api/plans/${encodeURIComponent(planNo)}`))
      if (res.status === 404) return null
      return parseBody<Plan>(res)
    },

    async create(input: PlanInput): Promise<Plan> {
      const res = await fetch(url('/api/plans'), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      })
      return parseBody<Plan>(res)
    },

    async update(planNo: string, patch: Partial<PlanInput>): Promise<Plan | null> {
      const res = await fetch(url(`/api/plans/${encodeURIComponent(planNo)}`), {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      if (res.status === 404) return null
      return parseBody<Plan>(res)
    },

    async overview(): Promise<Overview> {
      const res = await fetch(url('/api/overview'))
      return parseBody<Overview>(res)
    },
  }
}
