import { createFixtureApi } from './apiFixture'
import { createHttpApi } from './apiHttp'
import type { Overview, Plan, PlanInput, TodayTask } from './types'

export interface PlanApi {
  list(): Promise<Plan[]>
  get(planNo: string): Promise<Plan | null>
  create(input: PlanInput): Promise<Plan>
  update(planNo: string, patch: Partial<PlanInput>): Promise<Plan | null>
  overview(): Promise<Overview>
  activities(planNo: string): Promise<TodayTask[]>
  completeActivity(planNo: string, activityNo: string): Promise<void>
}

export function getPlanApi(): PlanApi {
  const baseUrl = import.meta.env.VITE_API_BASE_URL
  if (baseUrl && baseUrl.trim()) {
    return createHttpApi(baseUrl.trim())
  }
  return createFixtureApi()
}
