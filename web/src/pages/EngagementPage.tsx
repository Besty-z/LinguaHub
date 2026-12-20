import { useEffect, useState } from 'react'
import { Check, Flame, Medal, RefreshCw, Trophy } from 'lucide-react'
import Card from '../components/Card'
import { api } from '../api/client'

type Engagement = {
  learner_no: string
  display_name: string
  current_streak: number
  longest_streak: number
  total_days: number
  total_minutes: number
  points: number
  checked_in_today: boolean
  last_study_date: string | null
}

type LeaderboardEntry = Engagement & { rank: number; is_me: boolean }
type Leaderboard = {
  period_label: string
  entries: LeaderboardEntry[]
  my_rank: number
  notice: string
}

const numberFmt = new Intl.NumberFormat('zh-CN')

export default function EngagementPage() {
  const [summary, setSummary] = useState<Engagement | null>(null)
  const [leaderboard, setLeaderboard] = useState<Leaderboard | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [error, setError] = useState('')

  async function load() {
    setLoading(true)
    setError('')
    try {
      const [nextSummary, nextLeaderboard] = await Promise.all([
        api.get<Engagement>('/api/engagement'),
        api.get<Leaderboard>('/api/engagement/leaderboard?limit=20'),
      ])
      setSummary(nextSummary)
      setLeaderboard(nextLeaderboard)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '暂时无法加载排行榜')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => { void load() }, [])

  async function checkIn() {
    setSubmitting(true)
    setError('')
    try {
      const nextSummary = await api.post<Engagement>('/api/engagement/check-in', { minutes: 30 })
      setSummary(nextSummary)
      const nextLeaderboard = await api.get<Leaderboard>('/api/engagement/leaderboard?limit=20')
      setLeaderboard(nextLeaderboard)
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : '打卡失败，请稍后重试')
    } finally {
      setSubmitting(false)
    }
  }

  if (loading && !summary) return <div className="py-20 text-center text-gray-500">正在加载自律数据…</div>

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">排行榜与自律</h1>
          <p className="mt-1 text-sm text-gray-500">每天完成一次学习打卡，连续天数会自动累计。</p>
        </div>
        <button
          type="button"
          onClick={() => void checkIn()}
          disabled={submitting || summary?.checked_in_today}
          className="inline-flex items-center gap-2 rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-brand-700 disabled:cursor-not-allowed disabled:opacity-60"
        >
          {summary?.checked_in_today ? <Check size={16} /> : <Flame size={16} />}
          {summary?.checked_in_today ? '今日已打卡' : submitting ? '正在打卡…' : '今日打卡 +30 分钟'}
        </button>
      </header>

      {error && <p role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}

      {summary && (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <StatCard label="当前连续" value={`${summary.current_streak} 天`} icon={<Flame className="text-orange-500" size={18} />} />
          <StatCard label="最长连续" value={`${summary.longest_streak} 天`} icon={<Trophy className="text-amber-500" size={18} />} />
          <StatCard label="累计学习" value={`${summary.total_days} 天`} icon={<Medal className="text-brand-500" size={18} />} />
          <StatCard label="学习积分" value={numberFmt.format(summary.points)} icon={<RefreshCw className="text-emerald-500" size={18} />} />
        </div>
      )}

      <Card title={leaderboard ? `${leaderboard.period_label}排行榜` : '排行榜'} action={leaderboard ? <span className="text-sm text-slate-500">我的排名：第 {leaderboard.my_rank} 名</span> : undefined}>
        {leaderboard?.entries.length ? (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[620px] text-left text-sm">
              <thead className="border-b border-slate-100 text-xs text-slate-500">
                <tr><th className="px-3 py-3">排名</th><th className="px-3 py-3">学习者</th><th className="px-3 py-3">当前连续</th><th className="px-3 py-3">累计天数</th><th className="px-3 py-3">积分</th></tr>
              </thead>
              <tbody>
                {leaderboard.entries.map((entry) => (
                  <tr key={entry.learner_no} className={entry.is_me ? 'bg-brand-50/70 font-medium' : 'border-b border-slate-50'}>
                    <td className="px-3 py-3">{entry.rank <= 3 ? ['🥇', '🥈', '🥉'][entry.rank - 1] : entry.rank}</td>
                    <td className="px-3 py-3"><div>{entry.display_name}{entry.is_me && <span className="ml-2 rounded-full bg-brand-100 px-2 py-0.5 text-xs text-brand-700">我</span>}</div><div className="text-xs text-slate-400">{entry.learner_no}</div></td>
                    <td className="px-3 py-3">{entry.current_streak} 天</td>
                    <td className="px-3 py-3">{entry.total_days} 天</td>
                    <td className="px-3 py-3">{numberFmt.format(entry.points)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <p className="py-8 text-center text-sm text-slate-500">还没有排行榜数据，完成一次今日打卡吧。</p>}
        {leaderboard && <p className="mt-4 text-xs text-slate-400">{leaderboard.notice}</p>}
      </Card>
    </div>
  )
}

function StatCard({ label, value, icon }: { label: string; value: string; icon: React.ReactNode }) {
  return <div className="rounded-xl border border-slate-100 bg-white p-4 shadow-sm"><div className="mb-2 flex items-center justify-between text-sm text-slate-500">{label}{icon}</div><div className="text-2xl font-bold text-slate-900">{value}</div></div>
}
