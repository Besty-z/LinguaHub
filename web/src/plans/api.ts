import { createFixtureApi } from './apiFixture'
import { createHttpApi } from './apiHttp'
import type {
  ActivityInput,
  ActivityPatch,
  Overview,
  Plan,
  PlanInput,
  TodayTask,
  TrimSummary,
} from './types'

export interface PlanApi {
  list(): Promise<Plan[]>
  get(planNo: string): Promise<Plan | null>
  create(input: PlanInput): Promise<Plan>
  update(planNo: string, patch: Partial<PlanInput>): Promise<Plan | null>
  /** 删除计划及其排期 */
  remove(planNo: string): Promise<void>
  overview(): Promise<Overview>
  activities(planNo: string): Promise<TodayTask[]>
  completeActivity(planNo: string, activityNo: string): Promise<void>
  /** 标记完成、跳过（带原因）、顺延（改日期）或修改学习内容 */
  updateActivity(planNo: string, activityNo: string, patch: ActivityPatch): Promise<TodayTask>
  /** 在计划周期内自定义一条学习内容 */
  createActivity(planNo: string, input: ActivityInput): Promise<TodayTask>
  /** 删除一条学习内容 */
  removeActivity(planNo: string, activityNo: string): Promise<void>
  /** 今天只有几分钟：保留最重要项，其余顺延 */
  trimToday(planNo: string, minutes: number): Promise<TrimSummary>
}

export function getPlanApi(): PlanApi {
  const baseUrl = import.meta.env.VITE_API_BASE_URL
  if (baseUrl && baseUrl.trim()) {
    return createHttpApi(baseUrl.trim())
  }
  return createFixtureApi()
}
