import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Pencil } from 'lucide-react'
import Card from '../components/Card'
import { t } from '../i18n'
import { getPlanApi } from '../plans/api'
import { examLabel, skillLabel } from '../plans/mapper'
import { buildWeekSchedule } from '../plans/schedule'
import type { Plan } from '../plans/types'

export default function PlanDetailPage() {
  const { planNo } = useParams<{ planNo: string }>()
  const [plan, setPlan] = useState<Plan | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)

  useEffect(() => {
    let active = true
    async function run() {
      if (!planNo) return
      setLoading(true)
      try {
        const p = await getPlanApi().get(planNo)
        if (!active) return
        if (!p) {
          setNotFound(true)
        } else {
          setPlan(p)
        }
      } finally {
        if (active) setLoading(false)
      }
    }
    run()
    return () => {
      active = false
    }
  }, [planNo])

  if (loading) {
    return (
      <div className="py-20 text-center text-gray-500">
        <div className="mb-3 inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
        <div>{t('plan.loading')}</div>
      </div>
    )
  }

  if (notFound || !plan) {
    return (
      <div className="py-20 text-center text-gray-500">
        <p>{t('plan.notFound')}</p>
        <Link to="/" className="btn-primary mt-4 inline-block text-sm">
          {t('plan.back')}
        </Link>
      </div>
    )
  }

  const schedule = buildWeekSchedule(plan)
  const dateFmt = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(plan.createdAt))

  return (
    <div className="space-y-6">
      <header className="flex items-center justify-between">
        <h1 className="text-2xl font-bold text-gray-900">{t('plan.detail.title')}</h1>
        <Link
          to={`/plans/${plan.planNo}/edit`}
          className="btn-ghost inline-flex items-center gap-1"
        >
          <Pencil size={14} />
          {t('plan.editLabel')}
        </Link>
      </header>

      <Card title={t('plan.overview')}>
        <dl className="grid grid-cols-1 gap-4 text-sm sm:grid-cols-2">
          <Row label={t('plan.planNo')} value={`计划编号 ${plan.planNo}`} />
          <Row label={t('plan.exam')} value={examLabel(plan.exam)} />
          <Row label={t('plan.startLevel')} value={plan.startLevel} />
          <Row label={t('plan.targetScore')} value={`${plan.targetScore} 分`} />
          <Row label={t('plan.weeks')} value={`${plan.weeks} 周`} />
          <Row label={t('plan.dailyMinutes')} value={`${plan.dailyMinutes} 分钟`} />
          <Row label={t('plan.createdAt')} value={dateFmt} />
        </dl>
      </Card>

      <Card title={t('plan.weekSchedule')}>
        <ol className="space-y-4">
          {schedule.map((item) => (
            <li key={item.week} className="rounded-lg border border-gray-100 p-4">
              <div className="mb-2 flex items-center gap-2">
                <span className="rounded-full bg-brand-500 px-2 py-0.5 text-xs font-medium text-white">
                  第 {item.week} 周
                </span>
                <span className="text-sm font-medium text-gray-700">
                  重点：<span className="text-brand-700">{skillLabel(item.focus)}</span>
                </span>
              </div>
              <ul className="ml-6 list-disc space-y-1 text-sm text-gray-600">
                {item.tasks.map((task, idx) => (
                  <li key={idx}>{task}</li>
                ))}
              </ul>
            </li>
          ))}
        </ol>
      </Card>

      <div>
        <Link to="/" className="btn-ghost text-sm">
          {t('plan.back')}
        </Link>
      </div>
    </div>
  )
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs text-gray-500">{label}</dt>
      <dd className="mt-0.5 text-gray-900">{value}</dd>
    </div>
  )
}
