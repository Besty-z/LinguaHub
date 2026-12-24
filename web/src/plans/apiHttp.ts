import type {
  ActivityInput,
  ActivityPatch,
  Overview,
  Plan,
  PlanInput,
  TodayTask,
  TrimSummary,
} from './types'
import type { PlanApi } from './api'

export function createHttpApi(baseUrl: string): PlanApi {
  const url = (p: string) => `${baseUrl.replace(/\/+$/, '')}${p}`
  const headers = () => {
    const token = localStorage.getItem('linguahub:token')
    return { 'Content-Type': 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) }
  }

  async function parseBody<T>(res: Response): Promise<T> {
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return (await res.json()) as T
  }

  async function patchActivity(
    planNo: string,
    activityNo: string,
    patch: ActivityPatch,
  ): Promise<TodayTask> {
    const res = await fetch(
      url(
        `/api/plans/${encodeURIComponent(planNo)}/activities/${encodeURIComponent(activityNo)}`,
      ),
      {
        method: 'PATCH',
        headers: headers(),
        body: JSON.stringify(patch),
      },
    )
    return parseBody<TodayTask>(res)
  }

  return {
    async list(): Promise<Plan[]> {
      const res = await fetch(url('/api/plans'), { headers: headers() })
      return parseBody<Plan[]>(res)
    },

    async get(planNo: string): Promise<Plan | null> {
      const res = await fetch(url(`/api/plans/${encodeURIComponent(planNo)}`), { headers: headers() })
      if (res.status === 404) return null
      return parseBody<Plan>(res)
    },

    async create(input: PlanInput): Promise<Plan> {
      const res = await fetch(url('/api/plans'), {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify(input),
      })
      return parseBody<Plan>(res)
    },

    async update(planNo: string, patch: Partial<PlanInput>): Promise<Plan | null> {
      const res = await fetch(url(`/api/plans/${encodeURIComponent(planNo)}`), {
        method: 'PATCH',
        headers: headers(),
        body: JSON.stringify(patch),
      })
      if (res.status === 404) return null
      return parseBody<Plan>(res)
    },

    async remove(planNo: string): Promise<void> {
      const res = await fetch(url(`/api/plans/${encodeURIComponent(planNo)}`), {
        method: 'DELETE',
        headers: headers(),
      })
      if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`)
    },

    async overview(): Promise<Overview> {
      const res = await fetch(url('/api/overview'), { headers: headers() })
      return parseBody<Overview>(res)
    },

    async activities(planNo: string): Promise<TodayTask[]> {
      const res = await fetch(url(`/api/plans/${encodeURIComponent(planNo)}/activities`), {
        headers: headers(),
      })
      return parseBody<TodayTask[]>(res)
    },

    async completeActivity(planNo: string, activityNo: string): Promise<void> {
      await patchActivity(planNo, activityNo, { status: 'completed' })
    },

    async updateActivity(
      planNo: string,
      activityNo: string,
      patch: ActivityPatch,
    ): Promise<TodayTask> {
      return patchActivity(planNo, activityNo, patch)
    },

    async createActivity(planNo: string, input: ActivityInput): Promise<TodayTask> {
      const res = await fetch(url(`/api/plans/${encodeURIComponent(planNo)}/activities`), {
        method: 'POST',
        headers: headers(),
        body: JSON.stringify(input),
      })
      return parseBody<TodayTask>(res)
    },

    async removeActivity(planNo: string, activityNo: string): Promise<void> {
      const res = await fetch(
        url(
          `/api/plans/${encodeURIComponent(planNo)}/activities/${encodeURIComponent(activityNo)}`,
        ),
        { method: 'DELETE', headers: headers() },
      )
      if (!res.ok && res.status !== 404) throw new Error(`HTTP ${res.status}`)
    },

    async trimToday(planNo: string, minutes: number): Promise<TrimSummary> {
      const res = await fetch(
        url(`/api/plans/${encodeURIComponent(planNo)}/trim-today`),
        {
          method: 'POST',
          headers: headers(),
          body: JSON.stringify({ minutes }),
        },
      )
      return parseBody<TrimSummary>(res)
    },
  }
}
