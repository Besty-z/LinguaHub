export type SpeakingScore = {
  total: number
  max_total: 20
  score_type: 'formative_text_only'
  task_completion: { score: number; evidence: string }
  vocabulary: { score: number; evidence: string }
  grammar: { score: number; evidence: string }
  coherence: { score: number; evidence: string }
  strengths: string[]
  improvements: string[]
  sample_notice: string
}

const DIMENSIONS: { key: keyof Pick<SpeakingScore, 'task_completion' | 'vocabulary' | 'grammar' | 'coherence'>; label: string }[] = [
  { key: 'task_completion', label: '内容与任务完成' },
  { key: 'vocabulary', label: '词汇运用' },
  { key: 'grammar', label: '语法表达' },
  { key: 'coherence', label: '连贯与可理解度' },
]

export function parseSpeakingScore(content: string): SpeakingScore | null {
  try {
    const value = JSON.parse(content) as Partial<SpeakingScore>
    const keys = ['task_completion', 'vocabulary', 'grammar', 'coherence'] as const
    if (value.score_type !== 'formative_text_only' || value.max_total !== 20) return null
    if (!Number.isInteger(value.total) || value.total! < 0 || value.total! > 20) return null
    if (!value.strengths?.length || !value.improvements?.length || typeof value.sample_notice !== 'string') return null
    for (const key of keys) {
      const dimension = value[key]
      if (!dimension || !Number.isInteger(dimension.score) || dimension.score < 0 || dimension.score > 5 || !dimension.evidence) return null
    }
    const sum = keys.reduce((total, key) => total + value[key]!.score, 0)
    if (sum !== value.total) return null
    return value as SpeakingScore
  } catch {
    return null
  }
}

export default function SpeakingScoreCard({ score }: { score: SpeakingScore }) {
  return (
    <section className="rounded-xl border border-violet-200 bg-violet-50 p-4" data-testid="speaking-score">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h2 className="mb-1 font-semibold text-violet-950">口语练习参考评分</h2>
          <p className="mb-0 text-xs text-violet-800">文字作答形成性反馈，不是雅思/四六级官方分数；不评价发音</p>
        </div>
        <p className="mb-0 text-2xl font-bold text-violet-900"><span data-testid="speaking-score-total">{score.total}</span><span className="text-sm font-normal"> / 20</span></p>
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        {DIMENSIONS.map(({ key, label }) => (
          <article key={key} className="rounded-lg bg-white p-3">
            <div className="flex justify-between gap-2 text-sm"><h3 className="font-medium text-slate-800">{label}</h3><span className="font-semibold">{score[key].score} / 5</span></div>
            <p className="mb-0 mt-2 text-sm text-slate-600">{score[key].evidence}</p>
          </article>
        ))}
      </div>
      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div><h3 className="text-sm font-semibold text-slate-800">表达亮点</h3><ul className="mb-0 pl-5 text-sm text-slate-700">{score.strengths.map((item, i) => <li key={i}>{item}</li>)}</ul></div>
        <div><h3 className="text-sm font-semibold text-slate-800">下一步建议</h3><ul className="mb-0 pl-5 text-sm text-slate-700">{score.improvements.map((item, i) => <li key={i}>{item}</li>)}</ul></div>
      </div>
      <p className="mb-0 mt-3 text-xs text-slate-500">{score.sample_notice}</p>
    </section>
  )
}
