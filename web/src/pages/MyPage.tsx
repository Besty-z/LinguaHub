import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { api } from '../api/client'
import { usePlanContext } from '../plans/context'
import { examLabel } from '../plans/mapper'
import { BookOpen, CalendarCheck, ChartNoAxesColumnIncreasing, CircleAlert, Clock3, Layers, MessageCircle, RefreshCw, ChevronDown } from 'lucide-react'

const AVATARS = ['👤', '👨', '👩', '🧑', '👨‍💼', '👩‍💼', '🧑‍🎓', '🦊', '🐼', '🐱', '🐻', '🦉'] as const

type Filter = '全部' | 'AI 助手' | '错题复习' | '生词复习' | '学习进展'
type HistoryItem = { id: string; type: Exclude<Filter, '全部'>; title: string; summary: string; date: string; to: string; icon: typeof BookOpen; children?: HistoryItem[] }

const dateOf = (value: unknown) => value ? new Date(String(value)).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : '最近'

export default function MyPage() {
  const [filter, setFilter] = useState<Filter>('全部')
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [overview, setOverview] = useState<any>(null)
  const [engagement, setEngagement] = useState<any>(null)
  const [items, setItems] = useState<HistoryItem[]>([])
  const [aiExpanded, setAiExpanded] = useState(false)
  const [avatarOpen, setAvatarOpen] = useState(false)
  const [avatar, setAvatar] = useState<string>(() => localStorage.getItem('linguahub:avatar') || '👤')
  const session = JSON.parse(localStorage.getItem('linguahub:session') || '{}') as { account?: string; displayName?: string; role?: string }

  function pickAvatar(emoji: string) {
    localStorage.setItem('linguahub:avatar', emoji)
    setAvatar(emoji)
    setAvatarOpen(false)
  }

  useEffect(() => {
    function closeOnClick(e: MouseEvent) {
      const el = e.target as HTMLElement
      if (!el.closest('[data-avatar-picker]')) setAvatarOpen(false)
    }
    if (avatarOpen) document.addEventListener('click', closeOnClick)
    return () => document.removeEventListener('click', closeOnClick)
  }, [avatarOpen])

  useEffect(() => {
    let active = true
    Promise.allSettled([
      api.get<any>('/api/overview'),
      api.get<any>('/api/engagement'),
      api.get<any[]>('/api/mistakes'),
      api.get<any[]>('/api/vocabulary/review'),
      api.get<any[]>('/api/speaking/sessions'),
    ]).then((results) => {
      if (!active) return
      const [o, e, mistakes, words, speaking] = results
      if (o.status === 'fulfilled') setOverview(o.value)
      if (e.status === 'fulfilled') setEngagement(e.value)
      const next: HistoryItem[] = []
      if (speaking.status === 'fulfilled') {
        const sessions = (speaking.value || []).slice(0, 20) as any[]
        if (sessions.length) {
          const children: HistoryItem[] = sessions.map((s: any, idx: number) => ({
            id: s.session_no,
            type: 'AI 助手',
            title: `第 ${sessions.length - idx} 次对话`,
            summary: s.status === 'completed' ? '已完成' : '进行中',
            date: dateOf(s.ended_at || s.started_at),
            to: '/practice/speaking/ai/history',
            icon: MessageCircle,
          }))
          next.push({
            id: 'ai-summary',
            type: 'AI 助手',
            title: 'AI 助手对话',
            summary: `共 ${sessions.length} 次对话，点击展开`,
            date: children[0].date,
            to: '',
            icon: MessageCircle,
            children,
          })
        }
      }
      if (mistakes.status === 'fulfilled' && mistakes.value?.length) next.push({ id: 'mistakes', type: '错题复习', title: '错题复习', summary: `待复习 ${mistakes.value.length} 题`, date: '当前', to: '/review/mistakes', icon: CircleAlert })
      if (words.status === 'fulfilled' && words.value?.length) next.push({ id: 'words', type: '生词复习', title: '生词复习', summary: `词库中有 ${words.value.length} 个词`, date: '当前', to: '/vocabulary/review', icon: BookOpen })
      if (o.status === 'fulfilled') next.push({ id: 'progress', type: '学习进展', title: '学习进展', summary: '查看听说读写技能变化', date: '当前', to: '/progress', icon: ChartNoAxesColumnIncreasing })
      setItems(next)
      if (results.every((r) => r.status === 'rejected')) setError('暂时无法加载学习数据，请稍后重试')
      setLoading(false)
    })
    return () => { active = false }
  }, [])

  const visible = useMemo(() => filter === '全部' ? items : items.filter((item) => item.type === filter), [filter, items])
  const { overview: planOverview, refresh: refreshPlan } = usePlanContext()
  useEffect(() => {
    void refreshPlan()
  }, [refreshPlan])
  const activePlan = planOverview?.currentPlan ?? null
  const todayTasks = planOverview?.todayTasks ?? []
  const todayDone = todayTasks.filter((task) => task.done).length
  const overdueCount = planOverview?.overdueTasks?.length ?? 0
  const streak = engagement?.current_streak ?? engagement?.streak_days ?? 0
  const reviewCount = overview?.reviewCount ?? 0

  return <div className="space-y-6">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><p className="text-sm text-slate-500">个人学习中心</p><h1 className="text-3xl font-bold text-slate-900">我的</h1></div><Link to="/progress" className="inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm text-slate-700 hover:bg-slate-50"><ChartNoAxesColumnIncreasing className="h-4 w-4" />查看完整进展</Link></div>
    <section className="grid gap-3 sm:grid-cols-3">
      <div className="relative rounded-xl border bg-white p-4" data-avatar-picker>
        <p className="text-sm text-slate-500">学习者</p>
        <div className="mt-2 flex items-center gap-3">
          <button
            type="button"
            onClick={() => setAvatarOpen((v) => !v)}
            className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full border border-slate-200 bg-slate-50 text-2xl transition hover:border-brand-400 hover:bg-brand-50"
            aria-label="选择头像"
          >
            <span>{avatar}</span>
            <ChevronDown className="absolute -bottom-0.5 -right-0.5 h-3 w-3 rounded-full bg-white text-slate-400 border border-slate-200" />
          </button>
          <div>
            <p className="font-semibold">{session.displayName || session.account || '学习者'}</p>
            <p className="text-xs text-slate-400">{session.account || session.role || ''}</p>
          </div>
        </div>
        {avatarOpen && (
          <div className="absolute left-0 top-full z-10 mt-2 grid w-52 grid-cols-6 gap-1 rounded-lg border bg-white p-2 shadow-lg">
            {AVATARS.map((emoji) => (
              <button
                key={emoji}
                type="button"
                onClick={() => pickAvatar(emoji)}
                className={`flex h-8 w-8 items-center justify-center rounded-md text-xl transition hover:bg-brand-50 ${emoji === avatar ? 'bg-brand-100 ring-1 ring-brand-400' : ''}`}
                aria-label={`选择头像 ${emoji}`}
              >
                {emoji}
              </button>
            ))}
          </div>
        )}
      </div>
      <div className="rounded-xl border bg-white p-4"><p className="flex items-center gap-2 text-sm text-slate-500"><CalendarCheck className="h-4 w-4" />连续学习</p><p className="mt-1 text-2xl font-bold">{streak} 天</p></div>
      <div className="rounded-xl border bg-white p-4"><p className="flex items-center gap-2 text-sm text-slate-500"><RefreshCw className="h-4 w-4" />待复习</p><p className="mt-1 text-2xl font-bold">{reviewCount} 项</p></div>
    </section>
    {activePlan && <section className="rounded-xl border bg-brand-50/40 p-4"><div className="flex flex-wrap items-center justify-between gap-2"><div><p className="text-sm text-slate-500">当前计划</p><h2 className="font-semibold">{examLabel(activePlan.exam)} · 目标 {activePlan.targetScore} 分 · {activePlan.weeks} 周</h2><p className="text-sm text-slate-600">每日 {activePlan.dailyMinutes} 分钟 · 今日已完成 {todayDone}/{todayTasks.length}{overdueCount ? ` · 待补做 ${overdueCount} 项` : ''}</p></div><Link className="text-sm text-brand-700" to={`/plans/${activePlan.planNo}`}>查看计划</Link></div></section>}
    <section className="rounded-xl border bg-white"><div className="flex flex-wrap items-center justify-between gap-3 border-b p-4"><div><h2 className="text-lg font-semibold">最近学习</h2><p className="text-sm text-slate-500">从已有学习记录中汇总</p></div><div className="flex flex-wrap gap-2">{(['全部', 'AI 助手', '错题复习', '生词复习', '学习进展'] as Filter[]).map((name) => <button key={name} onClick={() => setFilter(name)} className={`rounded-md px-3 py-1.5 text-sm ${filter === name ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}>{name}</button>)}</div></div>
      {loading ? <div className="p-8 text-center text-slate-500">正在加载学习记录…</div> : error ? <div className="p-8 text-center text-rose-600">{error}</div> : visible.length === 0 ? <div className="p-8 text-center text-slate-500">暂无{filter === '全部' ? '' : filter}记录</div> : <div className="divide-y">{visible.map((item) => {
        const Icon = item.icon
        if (item.children?.length) {
          return (
            <div key={item.id}>
              <button
                type="button"
                onClick={() => setAiExpanded((v) => !v)}
                className="flex w-full items-center gap-3 p-4 text-left hover:bg-slate-50"
                aria-expanded={aiExpanded}
              >
                <span className="rounded-lg bg-brand-50 p-2 text-brand-700"><Icon className="h-5 w-5" /></span>
                <span className="min-w-0 flex-1">
                  <span className="block font-medium text-slate-800">{item.title}</span>
                  <span className="block text-sm text-slate-500">{item.summary}</span>
                </span>
                <span className="flex items-center gap-1 text-xs text-slate-400"><Clock3 className="h-3.5 w-3.5" />{item.date}</span>
                <ChevronDown className={`h-4 w-4 text-slate-400 transition-transform ${aiExpanded ? 'rotate-180' : ''}`} />
              </button>
              {aiExpanded && (
                <div className="bg-slate-50/60">
                  {item.children.map((child) => {
                    const ChildIcon = child.icon
                    return (
                      <Link key={child.id} to={child.to} className="flex items-center gap-3 border-t border-slate-100 py-3 pl-12 pr-4 hover:bg-slate-100">
                        <ChildIcon className="h-4 w-4 text-slate-400" />
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm text-slate-700">{child.title}</span>
                          <span className="block text-xs text-slate-400">{child.summary}</span>
                        </span>
                        <span className="flex items-center gap-1 text-xs text-slate-400"><Clock3 className="h-3 w-3" />{child.date}</span>
                      </Link>
                    )
                  })}
                </div>
              )}
            </div>
          )
        }
        return <Link key={item.id} to={item.to} className="flex items-center gap-3 p-4 hover:bg-slate-50"><span className="rounded-lg bg-brand-50 p-2 text-brand-700"><Icon className="h-5 w-5" /></span><span className="min-w-0 flex-1"><span className="block font-medium text-slate-800">{item.title}</span><span className="block text-sm text-slate-500">{item.summary}</span></span><span className="flex items-center gap-1 text-xs text-slate-400"><Clock3 className="h-3.5 w-3.5" />{item.date}</span></Link>
      })}</div>}
    </section>
    <div className="grid gap-3 sm:grid-cols-3"><Link to="/practice/speaking/ai/history" className="rounded-xl border bg-white p-4 hover:border-brand-300"><MessageCircle className="h-5 w-5 text-brand-700" /><p className="mt-2 font-medium">AI 助手聊天记录</p></Link><Link to="/review/mistakes" className="rounded-xl border bg-white p-4 hover:border-brand-300"><CircleAlert className="h-5 w-5 text-amber-600" /><p className="mt-2 font-medium">错题复习</p></Link><Link to="/vocabulary/review" className="rounded-xl border bg-white p-4 hover:border-brand-300"><Layers className="h-5 w-5 text-emerald-600" /><p className="mt-2 font-medium">生词复习</p></Link></div>
  </div>
}
