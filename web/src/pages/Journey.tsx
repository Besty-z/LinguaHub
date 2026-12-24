import { useEffect, useRef, useState } from 'react'
import { api } from '../api/client'
import './journey.css'

export interface Scene { scene_no: string; title: string; icon: string; description: string; audience: string; audience_label: string; level: string; level_label: string; word_count: number }
export interface Metric { eligible: number; answered: number; correct: number; accuracy: number | null; participation: number | null; overall: number | null }
export interface Dashboard { recall: Metric; transfer: Metric; denominator_label: string; recent: { run_no: string; title: string; icon: string; state: string; state_label: string; opens_at: string | null; closes_at: string | null; review_run_no: string | null }[] }
export interface Run { run_no: string; title: string; icon: string; mode: string; answered: number; total: number; completed: boolean; correct: number; preview: { key: string; english: string; chinese: string; example: string; example_zh: string }[]; question: { index: number; phase: string; phase_label: string; prompt: string; tokens?: string[]; options?: string[] } | null; corrections: { phase_label: string; answer: string }[]; review_opens_at?: string; review_closes_at?: string }
export const percent = (value: number | null) => value === null ? '暂无样本' : `${value}%`
export const dateLabel = (value?: string | null) => value ? new Date(value).toLocaleString('zh-CN', { month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : ''
const audiences = [['children', '童趣探索', '好奇心是最好的起点'], ['campus', '校园日常', '把英语带进每一天'], ['adult', '生活职场', '为真实生活准备']]
type Companion = { id: string; name: string; emoji: string; role: string; greeting: string; tone: string }
const companions: Companion[] = [
  { id: 'fox', name: '小狐', emoji: '🦊', role: '鼓励型旅伴', greeting: '嗨！我会陪你一步一步把表达带进生活。', tone: 'fox' },
  { id: 'owl', name: '知知', emoji: '🦉', role: '思路型教练', greeting: '先观察线索，再自己说出来，记忆会更牢。', tone: 'owl' },
  { id: 'bot', name: '豆芽', emoji: '🤖', role: '节奏型助手', greeting: '准备好了吗？每次只挑战一个小目标。', tone: 'bot' },
]

export default function JourneyPage() {
  const [scenes, setScenes] = useState<Scene[]>([])
  const [dashboard, setDashboard] = useState<Dashboard | null>(null)
  const [audience, setAudience] = useState('adult')
  const [level, setLevel] = useState('starter')
  const [run, setRun] = useState<Run | null>(null)
  const [preview, setPreview] = useState(false)
  const [answer, setAnswer] = useState('')
  const [selected, setSelected] = useState<number[]>([])
  const [feedback, setFeedback] = useState<{ correct: boolean; expected: string; run: Run } | null>(null)
  const [companionIndex, setCompanionIndex] = useState(0)
  const [companionOpen, setCompanionOpen] = useState(false)
  const [coachMessage, setCoachMessage] = useState(companions[0].greeting)
  const [busy, setBusy] = useState(false)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const lock = useRef(false)
  const heading = useRef<HTMLHeadingElement>(null)
  const receive = (next: Run) => { setRun(next); setPreview(next.preview.length > 0); setFeedback(null); setAnswer(''); setSelected([]); setCoachMessage(companions[companionIndex].greeting) }
  const refresh = async () => {
    const [catalog, stats] = await Promise.all([api.get<Scene[]>('/api/journey/scenes'), api.get<Dashboard>('/api/journey/dashboard')])
    setScenes(catalog); setDashboard(stats)
  }
  const work = async (action: () => Promise<void>) => {
    if (lock.current) return
    lock.current = true; setBusy(true); setError('')
    try { await action() } catch (e) { setError(e instanceof Error ? e.message : '操作失败，请重试') }
    finally { lock.current = false; setBusy(false); setLoading(false) }
  }
  useEffect(() => { void work(refresh) }, []) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (run) heading.current?.focus() }, [run?.run_no, run?.answered, preview])
  const start = (scene: Scene) => work(async () => receive(await api.post<Run>('/api/journey/runs', { scene_no: scene.scene_no })))
  const resume = (no: string) => work(async () => receive(await api.get<Run>(`/api/journey/runs/${encodeURIComponent(no)}`)))
  const review = (no: string) => work(async () => receive(await api.post<Run>(`/api/journey/runs/${encodeURIComponent(no)}/review`)))
  const back = () => work(async () => { await refresh(); setRun(null); setFeedback(null) })
  const q = run?.question
  const activeCompanion = companions[companionIndex]
  const assembled = q?.tokens ? selected.map(i => q.tokens![i]).join(' ') : answer
  const chooseCompanion = (index: number) => {
    setCompanionIndex(index)
    setCoachMessage(companions[index].greeting)
    setCompanionOpen(false)
  }
  const askCompanion = () => {
    const message = feedback
      ? feedback.correct ? '答对了！把这个表达再默念一次，然后继续下一步。' : '这次先记住参考表达，下一题会换一个角度再遇见它。'
      : preview ? '先读懂意思和例句，准备好后我会陪你进入挑战。'
        : q?.phase === 'match' ? '先看英文词，再回想它在生活中对应的意思。'
          : q?.phase === 'build' ? '按自然的语序点击词块，发现不对可以点回去调整。'
            : '先独立想一想，不确定也可以诚实提交，练习记录会保留。'
    setCoachMessage(message)
  }
  const submit = () => work(async () => {
    if (!run || !q || !assembled.trim() || feedback) return
    const result = await api.post<{ correct: boolean; expected: string; run: Run }>(`/api/journey/runs/${encodeURIComponent(run.run_no)}/answers`, { index: q.index, answer: assembled.trim() })
    setFeedback(result)
  })

  return <div className="journey">
    <div className="j-topline"><span>每天一点，把英语变成自己的语言</span><span>词境小岛 · 原创情境学习</span></div>
    {error && <div role="alert" className="j-error">{error}<button onClick={() => void work(run ? async () => receive(await api.get<Run>(`/api/journey/runs/${run.run_no}`)) : refresh)} disabled={busy}>刷新重试</button></div>}
    {loading && <p role="status">正在准备你的旅程…</p>}
    {!run ? <>
      <section className="j-hero">
        <div><span className="j-kicker">学过，也能记得 · 记得，还能用</span><h1>每一个词，<br/>都有它的<span>生活现场。</span></h1><p>不赶进度，不背孤单的单词。<br/>和小狐狸一起，把新表达带进真实生活。</p><a className="j-primary" href="#journey-scenes">选择今天的目的地 <span aria-hidden="true">↗</span></a><small>约 3–5 分钟一关 · 难度自由选择 · 次日检验记忆</small></div>
        <div className="j-island" aria-label="AI旅伴互动区"><div className="j-orbit" aria-hidden="true">✦ <span>下一站，学以致用</span> ✦</div><div className="j-cloud cloud-one" aria-hidden="true"/><div className="j-cloud cloud-two" aria-hidden="true"/><div className="j-sun" aria-hidden="true"/><div className="j-hill" aria-hidden="true"/><div className="j-house" aria-hidden="true"><i/><b>词境驿站</b></div><div className="j-tree" aria-hidden="true">♣</div><button className={`j-companion-hero ${activeCompanion.tone}`} onClick={() => setCompanionOpen(!companionOpen)} aria-label={`选择${activeCompanion.name}作为AI旅伴`}><span className="j-avatar" aria-hidden="true">{activeCompanion.emoji}</span><span>AI旅伴 · {activeCompanion.name}</span></button><div className="j-note" aria-hidden="true">今天的新词，明天的底气。</div></div>
        <div className={`j-companion-picker ${companionOpen ? 'open' : ''}`} role="group" aria-label="选择AI旅伴" hidden={!companionOpen}>{companions.map((item, index) => <button key={item.id} aria-label={`${item.name}，${item.role}`} aria-pressed={companionIndex === index} className={companionIndex === index ? 'active' : ''} onClick={() => chooseCompanion(index)}><span className={`j-avatar ${item.tone}`} aria-hidden="true">{item.emoji}</span><span><strong>{item.name}</strong><small>{item.role}</small></span></button>)}</div>
      </section>
      <section id="journey-scenes" className="j-section"><div className="j-section-title"><div><span className="j-kicker">01 / 出发之前</span><h2>选择你的生活半径</h2></div><p>主题不等于年龄，适合你就好。</p></div>
        <div className="j-audiences" role="group" aria-label="情境主题">{audiences.map(([key, label, desc]) => <button key={key} aria-pressed={audience === key} className={audience === key ? 'active' : ''} onClick={() => setAudience(key)}><strong>{label}</strong><span>{desc}</span></button>)}</div>
        <div className="j-levels" role="group" aria-label="学习难度">{[['starter', '轻松入门'], ['stretch', '进阶表达']].map(([key, label]) => <button key={key} aria-pressed={level === key} className={level === key ? 'active' : ''} onClick={() => setLevel(key)}>{label}</button>)}<span>先选感兴趣的，再找适合的难度</span></div>
        <div className="j-scenes">{scenes.filter(s => s.audience === audience && s.level === level).map(s => <article className={`j-scene ${s.audience}`} key={s.scene_no}><div className="j-scene-art" aria-hidden="true"><span>{s.icon}</span><i>把英语用在这里</i></div><div className="j-scene-copy"><span className="j-kicker">{s.audience_label} · {s.level_label}</span><h3>{s.title}</h3><p>{s.description}</p><div className="j-card-bottom"><small>3 个词语 · 4 步挑战</small><button className="j-primary" disabled={busy} onClick={() => void start(s)}>开始探索 →</button></div></div></article>)}</div>
        <p className="j-footnote">首版 6 个原创场景。学习→配对→组句→独立回忆→情境运用；并非自由表达能力测评。</p>
      </section>
      <section className="j-section j-return"><div className="j-section-title"><div><span className="j-kicker">02 / 让记忆留下来</span><h2>你的旅程，明天继续</h2></div><button disabled={busy} onClick={() => void work(refresh)}>刷新进度</button></div>
        {!dashboard?.recent.length && <p className="j-empty">还没有旅行足迹。完成第一关后，我们会在这里为你安排次日复习。</p>}
        <div className="j-history">{dashboard?.recent.map(item => <article key={item.run_no}><span className="j-history-icon" aria-hidden="true">{item.icon}</span><div><h3>{item.title}</h3><small>{item.run_no} · {item.state_label}</small>{item.opens_at && <p>复习窗口：{dateLabel(item.opens_at)} — {dateLabel(item.closes_at)}</p>}</div>{item.state === 'learning' ? <button disabled={busy} onClick={() => void resume(item.run_no)}>继续学习</button> : item.state === 'due' ? <button className="j-primary" disabled={busy} onClick={() => void review(item.run_no)}>开始次日复习</button> : item.state === 'reviewed' && item.review_run_no ? <button disabled={busy} onClick={() => void resume(item.review_run_no!)}>查看复习结果</button> : <span className="j-badge">{item.state_label}</span>}</article>)}</div>
      </section>
      <section className="j-section"><div className="j-section-title"><div><span className="j-kicker">03 / 看见真实的掌握</span><h2>不只通关，还要留在记忆里</h2></div></div><div className="j-metrics">{dashboard && [['独立回忆', dashboard.recall], ['情境运用', dashboard.transfer]].map(([name, data]) => { const m = data as Metric; return <article key={name as string}><h3>{name as string}</h3><strong>{percent(m.accuracy)}</strong><p>已答正确率 · {m.correct} / {m.answered} 个已答机会</p><div><span>参与率 {percent(m.participation)}</span><span>总体命中率 {percent(m.overall)}</span></div><small>到期学习机会：{m.eligible} · 已答：{m.answered}</small></article> })}</div><p className="j-footnote">{dashboard?.denominator_label}。学习完成后 24–48 小时内无提示首答；回忆、运用分别统计。过期未答不算已掌握，暂无样本不代表零能力。仅作本题库练习反馈，不承诺学习提升。</p></section>
    </> : <section className="j-player">
      <div className="j-player-nav"><button disabled={busy} onClick={() => void back()}>← 返回小岛（进度已保存）</button><span>{run.mode === 'review' ? '次日复习 · 无提示首答' : '今天的情境任务'}</span></div>
      <h1 ref={heading} tabIndex={-1}>{run.icon} {run.title}</h1><p className="j-footnote">{run.run_no}</p><progress aria-label="闯关进度" max={run.total} value={run.answered}/><p className="j-progress-text">已完成 {run.answered} / {run.total} 步</p>
      <div className="j-coach j-coach-player"><span className={`j-avatar ${activeCompanion.tone}`} aria-hidden="true">{activeCompanion.emoji}</span><div><div className="j-coach-head"><h2>{preview ? '先认识，再出发' : `${activeCompanion.name}陪你练`}</h2><button type="button" onClick={askCompanion} aria-label={`让${activeCompanion.name}给提示`}>听听提示</button></div><p aria-live="polite">{coachMessage}</p></div></div>
      {preview ? <><div className="j-wordcards">{run.preview.map(w => <article key={w.key}><h3 lang="en">{w.english}</h3><strong>{w.chinese}</strong><p lang="en">{w.example}</p><small>{w.example_zh}</small></article>)}</div><button className="j-primary" onClick={() => { setPreview(false); setCoachMessage('我会在每一步陪着你，先试着自己完成。') }}>准备好了，开始挑战 →</button></> : feedback ? <div className={`j-feedback ${feedback.correct ? 'correct' : 'incorrect'}`} role="status"><span aria-hidden="true">{feedback.correct ? '✦' : '🌱'}</span><h2>{feedback.correct ? '表达正确，继续前进！' : '还差一点，记住这次相遇'}</h2><p>参考表达：<strong lang="en">{feedback.expected}</strong></p><p>系统按本题接受表达集合判定，不代表自由表达的全部可能。</p><button className="j-primary" onClick={() => receive(feedback.run)}>{feedback.run.completed ? '查看本次收获 →' : '下一步 →'}</button></div> : run.completed ? <div className="j-result"><span className="j-result-icon" aria-hidden="true">🏕️</span><h2>{run.mode === 'review' ? '次日复习已记录' : '今天的探索，完成了！'}</h2><p>首答正确 {run.correct} / {run.total}。{run.mode === 'learn' ? '通关不等于记住，明天再来检验。' : '你的回忆与运用结果已分别计入成效。'}</p>{run.review_opens_at && <div className="j-window">下次见面：{dateLabel(run.review_opens_at)} — {dateLabel(run.review_closes_at)}<br/><small>学习完成后 24–48 小时，回来做无提示复习。</small></div>}{run.corrections.length > 0 && <div className="j-corrections"><h3>把这些表达再带走一次</h3>{run.corrections.map((c, i) => <p key={i}><small>{c.phase_label}</small> <span lang="en">{c.answer}</span></p>)}</div>}<button className="j-primary" disabled={busy} onClick={() => void back()}>回到小岛，查看学习足迹</button></div> : q && <form onSubmit={e => { e.preventDefault(); void submit() }} className="j-question"><span className="j-kicker">{q.phase_label}</span><h2>{q.prompt}</h2>{q.phase === 'match' ? <div className="j-options">{q.options?.map(option => <button type="button" key={option} aria-pressed={answer === option} className={answer === option ? 'active' : ''} disabled={busy} onClick={() => setAnswer(option)}>{option}</button>)}</div> : q.phase === 'build' ? <><p className="j-footnote">按顺序选择词块；再次点击已选词块可以移除。</p><div className="j-assembly" aria-label="已组句子">{selected.length ? selected.map((tokenIndex, i) => <button type="button" key={tokenIndex} disabled={busy} onClick={() => setSelected(selected.filter((_, pos) => pos !== i))}>{q.tokens![tokenIndex]} ×</button>) : <span>你的句子会出现在这里…</span>}</div><div className="j-tokens">{q.tokens?.map((token, i) => <button type="button" key={i} disabled={busy || selected.includes(i)} onClick={() => setSelected([...selected, i])}>{token}</button>)}</div></> : <><label htmlFor="journey-answer">{q.phase === 'recall' ? '不看提示，试着回忆英文单词' : '请用英文写出完整表达（限定句意）'}</label><input id="journey-answer" lang="en" autoComplete="off" autoCapitalize="off" spellCheck={false} maxLength={300} value={answer} onChange={e => setAnswer(e.target.value)} disabled={busy}/><p className="j-footnote">不必担心大小写和句末标点。不会也可以提交“暂时想不起来”，如实记录更有帮助。</p></>}<button className="j-primary" type="submit" disabled={busy || !assembled.trim()}>{busy ? '正在保存…' : '确认我的答案 →'}</button></form>}
    </section>}
    <footer className="j-footer">慢慢来，每一次提取，都在让记忆扎根。 <span>✦</span></footer>
  </div>
}
