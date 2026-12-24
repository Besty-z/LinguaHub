import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Pencil, Trash2 } from 'lucide-react'
import Card from '../components/Card'
import { t } from '../i18n'
import { getPlanApi } from '../plans/api'
import { usePlanContext } from '../plans/context'
import { examLabel, skillLabel } from '../plans/mapper'
import type { Plan, TodayTask } from '../plans/types'

export default function PlanDetailPage() {
  const { planNo } = useParams<{ planNo: string }>()
  const navigate = useNavigate()
  const { deletePlan } = usePlanContext()
  const [plan, setPlan] = useState<Plan | null>(null)
  const [activities, setActivities] = useState<TodayTask[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function run() {
      if (!planNo) return
      setLoading(true)
      try {
        const api = getPlanApi()
        const p = await api.get(planNo)
        if (!active) return
        if (!p) {
          setNotFound(true)
        } else {
          setPlan(p)
          try {
            const items = await api.activities(planNo)
            if (active) setActivities(items)
          } catch {
            if (active) setActivities([])
          }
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

  const markDone = useCallback(
    async (activityNo: string) => {
      if (!planNo) return
      try {
        await getPlanApi().completeActivity(planNo, activityNo)
        setActivities(await getPlanApi().activities(planNo))
      } catch {
        // 失败时保持原样，用户可再点一次
      }
    },
    [planNo],
  )

  const weeks = useMemo(() => {
    const grouped = new Map<number, TodayTask[]>()
    activities.forEach((item) => {
      const week = item.week ?? 1
      grouped.set(week, [...(grouped.get(week) ?? []), item])
    })
    return [...grouped.entries()].sort((a, b) => a[0] - b[0])
  }, [activities])

  const handleDelete = useCallback(async () => {
    if (!planNo) return
    setDeleting(true)
    setDeleteError(null)
    try {
      await deletePlan(planNo)
      navigate('/')
    } catch {
      setDeleteError(t('plan.deleteError'))
      setDeleting(false)
    }
  }, [deletePlan, navigate, planNo])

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

  const dateFmt = new Intl.DateTimeFormat('zh-CN', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(plan.createdAt))

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-gray-900">{t('plan.detail.title')}</h1>
        <div className="flex items-center gap-2">
          <Link
            to={`/plans/${plan.planNo}/edit`}
            className="btn-ghost inline-flex items-center gap-1"
          >
            <Pencil size={14} />
            {t('plan.editLabel')}
          </Link>
          <button
            type="button"
            className="btn-ghost inline-flex items-center gap-1 hover:border-red-400 hover:text-red-600"
            onClick={() => {
              setConfirming(true)
              setDeleteError(null)
            }}
          >
            <Trash2 size={14} />
            {t('plan.delete')}
          </button>
        </div>
      </header>

      {confirming && (
        <div
          role="alertdialog"
          aria-label={t('plan.delete')}
          className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          <span>{t('plan.deleteConfirm')}</span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              className="btn-ghost border-red-300 bg-white text-red-600 hover:border-red-400 hover:text-red-700"
              onClick={() => void handleDelete()}
              disabled={deleting}
            >
              {t('plan.deleteConfirmYes')}
            </button>
            <button
              type="button"
              className="btn-ghost"
              onClick={() => setConfirming(false)}
              disabled={deleting}
            >
              {t('plan.deleteCancel')}
            </button>
          </div>
        </div>
      )}

      {deleteError && (
        <p role="alert" className="text-sm text-red-600">
          {deleteError}
        </p>
      )}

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
        {weeks.length > 0 ? (
          <div className="space-y-5">
            {weeks.map(([week, items]) => (
              <section key={week}>
                <div className="mb-2 flex items-center gap-2">
                  <span className="rounded-full bg-brand-500 px-2 py-0.5 text-xs font-medium text-white">
                    第 {week} 周
                  </span>
                  <span className="text-xs text-gray-500">
                    重点：{skillLabel(items[0]?.skill ?? 'READING')} · 共 {items.length} 项
                  </span>
                </div>
                <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {items.map((item) => (
                    <li key={item.id}>
                      <TaskCard task={item} onComplete={markDone} />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">
              暂时读不到任务详情，请稍后刷新；也可以直接进入对应练习页开始。
            </p>
            <div className="flex flex-wrap gap-2">
              <Link to="/practice/reading" className="btn-ghost text-xs">
                阅读练习
              </Link>
              <Link to="/practice/listening" className="btn-ghost text-xs">
                听力练习
              </Link>
              <Link to="/practice/writing" className="btn-ghost text-xs">
                写作练习
              </Link>
              <Link to="/practice/speaking" className="btn-ghost text-xs">
                口语练习
              </Link>
              <Link to="/vocabulary/review" className="btn-ghost text-xs">
                生词复习
              </Link>
            </div>
          </div>
        )}
      </Card>

      <div>
        <Link to="/" className="btn-ghost text-sm">
          {t('plan.back')}
        </Link>
      </div>
    </div>
  )
}

function TaskCard({
  task,
  onComplete,
}: {
  task: TodayTask
  onComplete: (activityNo: string) => Promise<void>
}) {
  return (
    <div className="flex h-full flex-col rounded-lg border border-gray-100 p-3">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="text-sm font-medium text-gray-900">
            {task.focus ?? task.title}
            {task.minutes ? (
              <span className="ml-1 text-xs font-normal text-gray-500">· 约 {task.minutes} 分钟</span>
            ) : null}
          </p>
          {task.detail && <p className="mt-1 text-sm text-gray-600">{task.detail}</p>}
          {task.title && task.title !== task.detail && (
            <p className="mt-0.5 text-xs text-gray-400">计划任务：{task.title}</p>
          )}
        </div>
        {task.done ? (
          <span
            className={`shrink-0 rounded-full px-2 py-0.5 text-xs ${
              task.achieved
                ? 'bg-emerald-50 text-emerald-700'
                : task.completionSource === 'practice'
                  ? 'bg-amber-50 text-amber-700'
                  : 'bg-slate-100 text-slate-500'
            }`}
            title={
              task.achieved
                ? '已完成且达到标准'
                : task.completionSource === 'practice'
                  ? '已完成练习但未达标，建议复习'
                  : '手动标记完成'
            }
          >
            {task.achieved
              ? '已达标'
              : task.completionSource === 'practice'
                ? '已完成 · 待复习'
                : '已完成（手动）'}
          </span>
        ) : null}
      </div>

      {task.reason && <p className="mt-2 text-xs text-gray-500">推荐原因：{task.reason}</p>}
      {task.completion && <p className="mt-1 text-xs text-gray-400">完成条件：{task.completion}</p>}
      {task.questionNo && <p className="mt-1 text-xs text-gray-400">题目编号：{task.questionNo}</p>}

      <div className="mt-auto flex flex-wrap items-center gap-2 pt-3">
        <Link
          to={task.href ?? '/practice/reading'}
          className="btn-primary inline-flex text-xs"
          aria-label={`${task.actionLabel ?? '开始学习'}：${task.focus ?? task.title}`}
        >
          {task.done ? '再做一次' : task.actionLabel ?? '开始学习'}
        </Link>
        {!task.done && (
          <button
            type="button"
            className="btn-ghost text-xs"
            onClick={() => void onComplete(task.id)}
            aria-label={`标记完成：${task.focus ?? task.title}`}
          >
            标记完成
          </button>
        )}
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
