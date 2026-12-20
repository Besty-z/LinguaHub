import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { Flame, Trophy } from 'lucide-react'
import { api } from '../api/client'

type Entry = {
  learner_no: string
  display_name: string
  current_streak: number
  total_days: number
  rank: number
  is_me: boolean
}

type Summary = { current_streak: number; total_days: number }
type Leaderboard = { entries: Entry[]; my_rank: number }

export default function HomeEngagementWidget() {
  const [summary, setSummary] = useState<Summary | null>(null)
  const [leaderboard, setLeaderboard] = useState<Leaderboard | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    let active = true
    Promise.all([
      api.get<Summary>('/api/engagement'),
      api.get<Leaderboard>('/api/engagement/leaderboard?limit=3'),
    ]).then(([nextSummary, nextLeaderboard]) => {
      if (!active) return
      setSummary(nextSummary)
      setLeaderboard(nextLeaderboard)
    }).catch(() => {
      if (active) setFailed(true)
    })
    return () => { active = false }
  }, [])

  return (
    <section
      data-testid="home-engagement-widget"
      className="home-engagement-widget"
      aria-label="自律天数与排行榜"
      style={{
        position: 'fixed',
        right: '1vw',
        top: 'calc(55.9vh - 15px)',
        zIndex: 3,
        width: 'clamp(230px, 17vw, 270px)',
        padding: '12px 14px',
        color: 'var(--lh-ink)',
        background: 'var(--lh-surface)',
        border: '1px solid var(--lh-border)',
        borderRadius: 2,
        boxShadow: '0 2px 6px rgba(120,100,60,0.16)',
      }}
    >
      <Link to="/leaderboard" className="home-engagement-link">
        <span className="home-engagement-title"><Flame size={17} aria-hidden="true" /> 自律天数</span>
        <span className="home-engagement-rank"><Trophy size={14} aria-hidden="true" /> 排行榜</span>
      </Link>

      {failed ? (
        <p className="home-engagement-loading" role="alert">暂时无法加载自律数据，请稍后重试。</p>
      ) : summary && leaderboard ? (
        <>
          <div className="home-engagement-summary">
            <div><strong>{summary.current_streak}</strong><span>连续天</span></div>
            <div><strong>{summary.total_days}</strong><span>累计天</span></div>
            <div><strong>第 {leaderboard.my_rank}</strong><span>我的排名</span></div>
          </div>
          <ol className="home-engagement-list" aria-label="自律排行榜前三名">
            {leaderboard.entries.map((entry) => (
              <li key={entry.learner_no} className={entry.is_me ? 'is-me' : ''}>
                <span>{entry.rank}. {entry.display_name}{entry.is_me ? '（我）' : ''}</span>
                <span>{entry.current_streak} 天</span>
              </li>
            ))}
          </ol>
          <Link className="home-engagement-more" to="/leaderboard">查看完整排行榜 →</Link>
        </>
      ) : (
        <p className="home-engagement-loading" role="status">正在加载自律数据…</p>
      )}
    </section>
  )
}
