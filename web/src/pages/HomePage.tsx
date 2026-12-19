import { Link } from 'react-router-dom'
import { AlertCircle, CalendarDays, Target } from 'lucide-react'
import Card from '../components/Card'
import { t } from '../i18n'
import { examLabel, skillLabel } from '../plans/mapper'
import { usePlanContext } from '../plans/context'

export default function HomePage() {
  const { overview, loading } = usePlanContext()

  if (loading && !overview) {
    return (
      <div className="py-20 text-center text-gray-500">
        <div className="mb-3 inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
        <div>{t('plan.loading')}</div>
      </div>
    )
  }

  const plan = overview?.currentPlan ?? null
  const tasks = overview?.todayTasks ?? []
  const skillProgress = overview?.skillProgress ?? []
  const reviewCount = overview?.reviewCount ?? 0

  const dateFmt = plan
    ? new Intl.DateTimeFormat('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(
        new Date(plan.createdAt),
      )
    : ''

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-gray-900">{t('home.title')}</h1>
        <p className="mt-1 text-sm text-gray-500">{t('app.subtitle')}</p>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {/* 考试方向 */}
        <Card title={t('home.examDirection')} action={<Target size={18} className="text-brand-500" />}>
          {plan ? (
            <div>
              <div className="text-lg font-semibold text-gray-900">{examLabel(plan.exam)}</div>
              <div className="mt-1 text-sm text-gray-500">
                目标 {plan.targetScore} 分 · 备考 {plan.weeks} 周
              </div>
            </div>
          ) : (
            <div>
              <p className="text-sm text-gray-500">{t('home.noPlan')}</p>
              <Link
                to="/plans/new"
                className="btn-primary mt-3 inline-flex items-center gap-1 text-sm"
              >
                {t('home.createPlan')}
              </Link>
            </div>
          )}
        </Card>

        {/* 当前计划 */}
        <Card title={t('home.currentPlan')}>
          {plan ? (
            <div>
              <Link
                to={`/plans/${plan.planNo}`}
                className="text-base font-semibold text-brand-700 hover:underline"
              >
                计划编号 {plan.planNo}
              </Link>
              <div className="mt-1 text-sm text-gray-500">
                {t('plan.createdAt')}：{dateFmt}
              </div>
            </div>
          ) : (
            <Link to="/plans/new" className="btn-primary text-sm">
              {t('home.createPlan')}
            </Link>
          )}
        </Card>

        {/* 今日安排 */}
        <Card title={t('home.today')} action={<CalendarDays size={18} className="text-brand-500" />}>
          {tasks.length === 0 ? (
            <p className="text-sm text-gray-400">{t('home.todayEmpty')}</p>
          ) : (
            <ul className="space-y-2">
              {tasks.map((task) => (
                <li key={task.id} className="flex items-center gap-2 text-sm">
                  <span
                    className={
                      'inline-block h-4 w-4 rounded-full border-2 ' +
                      (task.done ? 'border-emerald-500 bg-emerald-500' : 'border-gray-300')
                    }
                  />
                  <span className={task.done ? 'text-gray-400 line-through' : 'text-gray-800'}>
                    {task.title}
                  </span>
                  <span className="ml-auto rounded-full bg-brand-50 px-2 py-0.5 text-xs text-brand-700">
                    {skillLabel(task.skill)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        {/* 技能进展 */}
        <Card title={t('home.skillProgress')}>
          {skillProgress.length === 0 ? (
            <p className="text-sm text-gray-400">{t('home.todayEmpty')}</p>
          ) : (
            <div className="space-y-3">
              {skillProgress.map((sp) => (
                <div key={sp.skill}>
                  <div className="mb-1 flex items-center justify-between text-xs text-gray-600">
                    <span>{skillLabel(sp.skill)}</span>
                    <span>{sp.percent}%</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-gray-100">
                    <div
                      className="h-full rounded-full bg-brand-500 transition-all"
                      style={{ width: `${sp.percent}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* 待复习 */}
        <Card title={t('home.reviewEntry')} action={<AlertCircle size={18} className="text-amber-500" />}>
          <div className="flex items-center gap-2">
            <span className="text-3xl font-bold text-gray-900">{reviewCount}</span>
            <span className="text-sm text-gray-500">{t('home.reviewCount')}</span>
          </div>
        </Card>
      </div>
    </div>
  )
}
