import { useCallback, useEffect, useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import Card from '../components/Card'
import { Input } from '../components/ui/input'
import { t } from '../i18n'
import { getPlanApi } from '../plans/api'
import { usePlanContext } from '../plans/context'
import { SKILL_TYPES, examLabel, skillLabel } from '../plans/mapper'
import type { Plan, SkillType, TodayTask } from '../plans/types'

interface Draft {
  title: string
  skill: SkillType
  scheduledDate: string
}

function todayIso(): string {
  return new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())
}

function isoDate(value: string): string {
  const date = new Date(value)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

function planEndDate(plan: Plan): string {
  const date = new Date(plan.createdAt)
  date.setDate(date.getDate() + plan.weeks * 7)
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`
}

export default function PlanDetailPage() {
  const { planNo } = useParams<{ planNo: string }>()
  const navigate = useNavigate()
  const { deletePlan, refresh: refreshOverview } = usePlanContext()
  const [plan, setPlan] = useState<Plan | null>(null)
  const [activities, setActivities] = useState<TodayTask[]>([])
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [confirming, setConfirming] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [deleteError, setDeleteError] = useState<string | null>(null)

  const [editingId, setEditingId] = useState<string | null>(null)
  const [deletingId, setDeletingId] = useState<string | null>(null)
  const [draft, setDraft] = useState<Draft>({ title: '', skill: 'READING', scheduledDate: todayIso() })
  const [adding, setAdding] = useState(false)
  const [addDraft, setAddDraft] = useState<Draft>({
    title: '',
    skill: 'READING',
    scheduledDate: todayIso(),
  })
  const [itemBusy, setItemBusy] = useState(false)
  const [itemError, setItemError] = useState<string | null>(null)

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

  const reloadActivities = useCallback(async () => {
    if (!planNo) return
    try {
      setActivities(await getPlanApi().activities(planNo))
    } catch {
      setItemError(t('plan.itemSaveError'))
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

  function startEdit(task: TodayTask): void {
    setEditingId(task.id)
    setDeletingId(null)
    setItemError(null)
    setDraft({
      title: task.title,
      skill: task.skill,
      scheduledDate: task.scheduledDate ?? todayIso(),
    })
  }

  async function saveEdit(): Promise<void> {
    if (!planNo || !editingId) return
    const title = draft.title.trim()
    if (!title) {
      setItemError(t('plan.itemTitleRequired'))
      return
    }
    setItemBusy(true)
    setItemError(null)
    try {
      await getPlanApi().updateActivity(planNo, editingId, {
        title,
        skill: draft.skill,
        scheduledDate: draft.scheduledDate,
      })
      setEditingId(null)
      await reloadActivities()
      await refreshOverview()
    } catch {
      setItemError(t('plan.itemSaveError'))
    } finally {
      setItemBusy(false)
    }
  }

  async function removeItem(activityNo: string): Promise<void> {
    if (!planNo) return
    setItemBusy(true)
    setItemError(null)
    try {
      await getPlanApi().removeActivity(planNo, activityNo)
      setDeletingId(null)
      if (editingId === activityNo) setEditingId(null)
      await reloadActivities()
      await refreshOverview()
    } catch {
      setItemError(t('plan.itemDeleteError'))
    } finally {
      setItemBusy(false)
    }
  }

  async function addItem(): Promise<void> {
    if (!planNo) return
    const title = addDraft.title.trim()
    if (!title) {
      setItemError(t('plan.itemTitleRequired'))
      return
    }
    setItemBusy(true)
    setItemError(null)
    try {
      await getPlanApi().createActivity(planNo, {
        title,
        skill: addDraft.skill,
        scheduledDate: addDraft.scheduledDate,
      })
      setAddDraft({ title: '', skill: addDraft.skill, scheduledDate: addDraft.scheduledDate })
      setAdding(false)
      await reloadActivities()
      await refreshOverview()
    } catch {
      setItemError(t('plan.itemAddError'))
    } finally {
      setItemBusy(false)
    }
  }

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
  const minDate = isoDate(plan.createdAt)
  const maxDate = planEndDate(plan)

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
        <div className="mb-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-gray-500">{t('plan.scheduleHint')}</p>
            <button
              type="button"
              className="btn-ghost inline-flex items-center gap-1 text-xs"
              onClick={() => {
                setAdding((prev) => !prev)
                setItemError(null)
                setAddDraft((prev) => ({ ...prev, scheduledDate: prev.scheduledDate || todayIso() }))
              }}
            >
              <Plus size={14} />
              {t('plan.addContent')}
            </button>
          </div>

          {adding && (
            <div className="space-y-3 rounded-lg border border-brand-200 bg-brand-50/40 p-3">
              <ScheduleFields
                value={addDraft}
                onChange={setAddDraft}
                minDate={minDate}
                maxDate={maxDate}
              />
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  className="btn-primary text-xs"
                  onClick={() => void addItem()}
                  disabled={itemBusy}
                >
                  {t('plan.add')}
                </button>
                <button
                  type="button"
                  className="btn-ghost text-xs"
                  onClick={() => setAdding(false)}
                  disabled={itemBusy}
                >
                  {t('plan.cancel')}
                </button>
              </div>
            </div>
          )}

          {itemError && (
            <p role="alert" className="text-sm text-red-600">
              {itemError}
            </p>
          )}
        </div>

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
                      <TaskCard
                        task={item}
                        today={todayIso()}
                        editing={editingId === item.id}
                        deleting={deletingId === item.id}
                        busy={itemBusy}
                        draft={draft}
                        minDate={minDate}
                        maxDate={maxDate}
                        onDraftChange={setDraft}
                        onStartEdit={() => startEdit(item)}
                        onCancelEdit={() => setEditingId(null)}
                        onSaveEdit={() => void saveEdit()}
                        onAskDelete={() => {
                          setDeletingId(item.id)
                          setEditingId(null)
                        }}
                        onCancelDelete={() => setDeletingId(null)}
                        onDelete={() => void removeItem(item.id)}
                        onComplete={markDone}
                      />
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        ) : (
          <div className="space-y-4">
            <p className="text-sm text-gray-600">{t('plan.emptySchedule')}</p>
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

function ScheduleFields({
  value,
  onChange,
  minDate,
  maxDate,
}: {
  value: Draft
  onChange: (value: Draft) => void
  minDate: string
  maxDate: string
}) {
  return (
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
      <label className="text-xs text-gray-600">
        <span className="mb-1 block">{t('plan.contentTitle')}</span>
        <Input
          type="text"
          value={value.title}
          placeholder={t('plan.contentTitlePlaceholder')}
          maxLength={120}
          onChange={(e) => onChange({ ...value, title: e.target.value })}
        />
      </label>
      <label className="text-xs text-gray-600">
        <span className="mb-1 block">{t('plan.skill')}</span>
        <select
          className="input"
          value={value.skill}
          onChange={(e) => onChange({ ...value, skill: e.target.value as SkillType })}
        >
          {SKILL_TYPES.map((skill) => (
            <option key={skill} value={skill}>
              {skillLabel(skill)}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs text-gray-600">
        <span className="mb-1 block">{t('plan.contentDate')}</span>
        <Input
          type="date"
          value={value.scheduledDate}
          min={minDate}
          max={maxDate}
          onChange={(e) => onChange({ ...value, scheduledDate: e.target.value })}
        />
      </label>
    </div>
  )
}

function TaskCard({
  task,
  today,
  editing,
  deleting,
  busy,
  draft,
  minDate,
  maxDate,
  onDraftChange,
  onStartEdit,
  onCancelEdit,
  onSaveEdit,
  onAskDelete,
  onCancelDelete,
  onDelete,
  onComplete,
}: {
  task: TodayTask
  today: string
  editing: boolean
  deleting: boolean
  busy: boolean
  draft: Draft
  minDate: string
  maxDate: string
  onDraftChange: (draft: Draft) => void
  onStartEdit: () => void
  onCancelEdit: () => void
  onSaveEdit: () => void
  onAskDelete: () => void
  onCancelDelete: () => void
  onDelete: () => void
  onComplete: (activityNo: string) => Promise<void>
}) {
  if (editing) {
    return (
      <div className="flex h-full flex-col rounded-lg border border-brand-300 p-3">
        <ScheduleFields
          value={draft}
          onChange={onDraftChange}
          minDate={minDate}
          maxDate={maxDate}
        />
        <div className="mt-auto flex items-center gap-2 pt-3">
          <button type="button" className="btn-primary text-xs" onClick={onSaveEdit} disabled={busy}>
            {t('plan.saveItem')}
          </button>
          <button type="button" className="btn-ghost text-xs" onClick={onCancelEdit} disabled={busy}>
            {t('plan.cancel')}
          </button>
        </div>
      </div>
    )
  }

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
            <p className="mt-0.5 text-xs text-gray-400">
              {task.scheduledDate
                ? `${task.scheduledDate}${task.scheduledDate === today ? ' · 今天' : ''} · `
                : ''}
              计划任务：{task.title}
            </p>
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
        <button
          type="button"
          className="btn-ghost text-xs"
          onClick={onStartEdit}
          aria-label={`修改学习内容：${task.title}`}
        >
          {t('plan.editItem')}
        </button>
        {deleting ? (
          <span className="inline-flex flex-wrap items-center gap-2 text-xs text-red-600">
            {t('plan.itemDeleteConfirm')}
            <button
              type="button"
              className="btn-ghost border-red-300 bg-white text-xs text-red-600 hover:border-red-400 hover:text-red-700"
              onClick={onDelete}
              disabled={busy}
            >
              {t('plan.confirmDeleteItem')}
            </button>
            <button type="button" className="btn-ghost text-xs" onClick={onCancelDelete} disabled={busy}>
              {t('plan.cancel')}
            </button>
          </span>
        ) : (
          <button
            type="button"
            className="btn-ghost text-xs text-gray-500 hover:border-red-400 hover:text-red-600"
            onClick={onAskDelete}
            aria-label={`删除学习内容：${task.title}`}
          >
            {t('plan.deleteItem')}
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
