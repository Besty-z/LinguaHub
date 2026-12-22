import { useCallback, useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { BookMarked, Clock3, Search, SlidersHorizontal, Sparkles, Star, X } from 'lucide-react'

import { api } from '../api/client'
import type { VocabularyWord } from '../api/types'
import { lbl } from '../labels'
import { formatHistoryTime, readHistory, type HistoryItem } from '../lib/practiceHistory'
import {
  DIFFICULTY_VALUES,
  LISTENING_TYPE_VALUES,
  READING_TYPE_VALUES,
  WRITING_TOPIC_VALUES,
} from '../lib/practiceFilters'

export type PracticeSkill = 'listening' | 'reading' | 'writing' | 'speaking' | 'vocabulary'

const SKILL_LABEL: Record<PracticeSkill, string> = {
  listening: '听力',
  reading: '阅读',
  writing: '写作',
  speaking: '口语',
  vocabulary: '词汇',
}

const STOP_WORDS = new Set([
  'the', 'and', 'that', 'this', 'with', 'from', 'have', 'will', 'your', 'they', 'them', 'their',
  'there', 'these', 'those', 'about', 'which', 'would', 'could', 'should', 'what', 'when', 'where',
  'while', 'been', 'were', 'was', 'are', 'for', 'but', 'not', 'you', 'his', 'her', 'its', 'our',
  'into', 'than', 'then', 'also', 'such', 'more', 'most', 'some', 'because', 'however', 'been',
])

type Panel = 'history' | 'settings' | 'origin' | 'words' | null

type ResourceItem = {
  resource_no: string
  title: string
  source_name?: string
  skill_types?: string[]
}

type WordCard = {
  lemma: string
  phonetic?: string | null
  definitions: string[]
  vocabulary_no: string
  saved: boolean
}

export default function PracticeSidebar({ skill }: { skill: PracticeSkill }) {
  const [panel, setPanel] = useState<Panel>(null)
  const [searchParams, setSearchParams] = useSearchParams()
  const [history, setHistory] = useState<HistoryItem[]>([])
  const [keyword, setKeyword] = useState('')
  const [resources, setResources] = useState<ResourceItem[]>([])
  const [resourceLoading, setResourceLoading] = useState(false)
  const [resourceError, setResourceError] = useState('')
  const [text, setText] = useState('')
  const [words, setWords] = useState<WordCard[]>([])
  const [wordLoading, setWordLoading] = useState(false)
  const [wordError, setWordError] = useState('')

  useEffect(() => {
    if (panel === 'history') setHistory(readHistory(skill))
  }, [panel, skill])

  const searchOrigin = useCallback(async () => {
    setResourceLoading(true)
    setResourceError('')
    try {
      const params = new URLSearchParams({ skill })
      if (keyword.trim()) params.set('q', keyword.trim())
      const data = await api.get<ResourceItem[]>(`/api/resources?${params.toString()}`)
      setResources(data)
    } catch (err) {
      setResourceError(err instanceof Error ? err.message : '查询失败')
    } finally {
      setResourceLoading(false)
    }
  }, [keyword, skill])

  useEffect(() => {
    if (panel === 'origin' && resources.length === 0 && !resourceError) void searchOrigin()
    // 首次打开时加载该技能的资料题库
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [panel])

  const extractWords = async () => {
    const tokens = Array.from(
      new Set(
        (text.toLowerCase().match(/[a-z][a-z'-]{3,}/g) || []).filter((word) => !STOP_WORDS.has(word)),
      ),
    ).slice(0, 15)
    if (tokens.length === 0) {
      setWordError('没有识别到可提炼的英文单词，请粘贴一段英文原文')
      return
    }
    setWordLoading(true)
    setWordError('')
    try {
      const results = await Promise.all(
        tokens.map(async (token) => {
          const list = await api.get<VocabularyWord[]>(`/api/vocabulary/search?q=${encodeURIComponent(token)}`)
          return list.find((item) => item.lemma.toLowerCase() === token) || list[0] || null
        }),
      )
      setWords(
        results
          .filter((item): item is VocabularyWord => Boolean(item))
          .map((item) => ({
            lemma: item.lemma,
            phonetic: item.phonetic,
            definitions: item.definitions || [],
            vocabulary_no: item.vocabulary_no,
            saved: Boolean(item.saved),
          })),
      )
    } catch (err) {
      setWordError(err instanceof Error ? err.message : '提炼失败')
    } finally {
      setWordLoading(false)
    }
  }

  const toggleSave = async (word: WordCard) => {
    const path = `/api/vocabulary/${word.vocabulary_no}/favorite`
    const updated = word.saved ? await api.del<VocabularyWord>(path) : await api.post<VocabularyWord>(path)
    setWords((current) =>
      current.map((item) =>
        item.vocabulary_no === word.vocabulary_no ? { ...item, saved: Boolean(updated.saved) } : item,
      ),
    )
  }

  const setFilter = (key: string, value: string) => {
    const next = new URLSearchParams(searchParams)
    if (value) next.set(key, value)
    else next.delete(key)
    setSearchParams(next, { replace: true })
  }

  const tools: Array<{ key: Exclude<Panel, null>; label: string; icon: typeof Clock3 }> = [
    { key: 'history', label: '历史记录', icon: Clock3 },
    ...(skill === 'vocabulary'
      ? []
      : [{ key: 'settings' as const, label: '设置题型', icon: SlidersHorizontal }]),
    { key: 'origin', label: '查找原题', icon: Search },
    { key: 'words', label: '生词提炼', icon: Sparkles },
  ]

  const difficulty = searchParams.get('difficulty') ?? ''
  const questionType = searchParams.get('type') ?? ''
  const visiblePanel = tools.some((tool) => tool.key === panel) ? panel : null

  return (
    <>
      <div
        style={{ position: 'fixed', left: 10, top: '30vh', zIndex: 20 }}
        className="practice-rail hidden lg:flex flex-col gap-2"
        aria-label={`${SKILL_LABEL[skill]}练习工具栏`}
      >
        {tools.map((tool) => {
          const Icon = tool.icon
          const active = panel === tool.key
          return (
            <button
              key={tool.key}
              type="button"
              onClick={() => setPanel(active ? null : tool.key)}
              aria-pressed={active}
              className={`practice-rail-btn ${active ? 'is-active' : ''} flex w-16 flex-col items-center gap-1 rounded-lg border px-1 py-2 text-[11px] transition ${
                active
                  ? 'border-[#a8945f] bg-[#f3e9cf] text-[#4a3b22]'
                  : 'border-[#d8c9a2] bg-[rgba(251,246,233,0.95)] text-[#5d5544] hover:border-[#a8945f]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tool.label}
            </button>
          )
        })}
      </div>

      <div className="practice-mobile-bar lg:hidden fixed bottom-0 inset-x-0 z-20 flex border-t border-[#d8c9a2] bg-[rgba(251,246,233,0.98)]">
        {tools.map((tool) => {
          const Icon = tool.icon
          const active = panel === tool.key
          return (
            <button
              key={tool.key}
              type="button"
              onClick={() => setPanel(active ? null : tool.key)}
              className={`practice-mobile-btn ${active ? 'is-active' : ''} flex flex-1 flex-col items-center gap-0.5 py-2 text-[11px] ${
                active ? 'text-[#4a3b22]' : 'text-[#7a6f58]'
              }`}
            >
              <Icon className="h-4 w-4" />
              {tool.label}
            </button>
          )
        })}
      </div>

      {visiblePanel && (
        <aside
          className="practice-panel fixed z-20 w-[340px] max-w-[92vw] rounded-lg border border-[#d8c9a2] bg-[rgba(252,247,235,0.98)] shadow-xl"
          style={{ left: 78, top: '22vh', maxHeight: '60vh' }}
          aria-label={`${SKILL_LABEL[skill]}练习 - ${tools.find((t) => t.key === panel)?.label}`}
        >
          <div className="practice-panel-header flex items-center justify-between border-b border-[#e3d7ba] px-3 py-2">
            <span className="practice-panel-title text-sm font-semibold text-[#4a3b22]">
              {SKILL_LABEL[skill]} · {tools.find((t) => t.key === panel)?.label}
            </span>
            <button type="button" onClick={() => setPanel(null)} aria-label="关闭面板" className="practice-panel-close text-[#8a7a4e]">
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="overflow-y-auto px-3 py-2 text-sm" style={{ maxHeight: '52vh' }}>
            {panel === 'settings' && (
              <div className="space-y-3">
                <label className="block text-[12px] text-[#4a3b22]">
                  难度
                  <select
                    value={difficulty}
                    onChange={(event) => setFilter('difficulty', event.target.value)}
                    className="mt-1 w-full rounded border border-[#d8c9a2] bg-white px-2 py-1 text-sm"
                    aria-label="设置难度"
                  >
                    <option value="">全部难度</option>
                    {DIFFICULTY_VALUES.map((value) => (
                      <option key={value} value={value}>{lbl('difficulty', value)}</option>
                    ))}
                  </select>
                </label>

                {skill === 'reading' && (
                  <label className="block text-[12px] text-[#4a3b22]">
                    阅读类型
                    <select
                      value={questionType}
                      onChange={(event) => setFilter('type', event.target.value)}
                      className="mt-1 w-full rounded border border-[#d8c9a2] bg-white px-2 py-1 text-sm"
                      aria-label="设置阅读类型"
                    >
                      <option value="">全部类型</option>
                      {READING_TYPE_VALUES.map((value) => (
                        <option key={value} value={value}>{lbl('questionType', value)}</option>
                      ))}
                    </select>
                  </label>
                )}

                {skill === 'listening' && (
                  <label className="block text-[12px] text-[#4a3b22]">
                    听力类型
                    <select
                      value={questionType}
                      onChange={(event) => setFilter('type', event.target.value)}
                      className="mt-1 w-full rounded border border-[#d8c9a2] bg-white px-2 py-1 text-sm"
                      aria-label="设置听力类型"
                    >
                      <option value="">全部类型</option>
                      {LISTENING_TYPE_VALUES.map((value) => (
                        <option key={value} value={value}>{lbl('questionType', value)}</option>
                      ))}
                    </select>
                  </label>
                )}

                {skill === 'writing' && (
                  <label className="block text-[12px] text-[#4a3b22]">
                    作文题材
                    <select
                      value={questionType}
                      onChange={(event) => setFilter('type', event.target.value)}
                      className="mt-1 w-full rounded border border-[#d8c9a2] bg-white px-2 py-1 text-sm"
                      aria-label="设置作文题材"
                    >
                      <option value="">全部题材</option>
                      {WRITING_TOPIC_VALUES.map((value) => (
                        <option key={value} value={value}>{lbl('questionType', value)}</option>
                      ))}
                    </select>
                  </label>
                )}

                <p className="text-[11px] leading-5 text-[#8a7f66]">
                  修改后题目会立即刷新。切换练习或打开计划任务时仍会按新条件取题。
                </p>
              </div>
            )}

            {panel === 'history' && (
              <div className="space-y-2">
                {history.length === 0 ? (
                  <p className="text-xs text-[#8a7f66]">还没有{SKILL_LABEL[skill]}练习记录，完成一次练习后会自动记录。</p>
                ) : (
                  history.map((item, index) => (
                    <div key={`${item.at}-${index}`} className="rounded border border-[#e3d7ba] bg-white/70 px-2 py-1.5">
                      <div className="flex items-center justify-between text-[11px] text-[#8a7f66]">
                        <span>{formatHistoryTime(item.at)}</span>
                        {item.detail && <span>{item.detail}</span>}
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-[13px] text-[#4a3b22]">{item.title}</div>
                    </div>
                  ))
                )}
                {skill === 'speaking' && (
                  <Link to="/practice/speaking/ai/history" className="inline-block text-xs text-[#6b7a3a] underline">
                    查看口语陪练历史 →
                  </Link>
                )}
              </div>
            )}

            {panel === 'origin' && (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <input
                    value={keyword}
                    onChange={(event) => setKeyword(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') void searchOrigin()
                    }}
                    placeholder={`按关键词找${SKILL_LABEL[skill]}资料，如 2024 / 剑桥`}
                    className="min-w-0 flex-1 rounded border border-[#d8c9a2] bg-white px-2 py-1 text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => void searchOrigin()}
                    className="rounded bg-[#6b7a3a] px-3 py-1 text-xs font-semibold text-white"
                  >
                    查询
                  </button>
                </div>
                {resourceLoading && <p className="text-xs text-[#8a7f66]">查询中…</p>}
                {resourceError && <p className="text-xs text-red-700">{resourceError}</p>}
                {!resourceLoading && resources.length === 0 && !resourceError && (
                  <p className="text-xs text-[#8a7f66]">暂无匹配资料，可换关键词或去资料目录浏览。</p>
                )}
                {resources.map((item) => (
                  <Link
                    key={item.resource_no}
                    to={`/resources/${item.resource_no}`}
                    className="block rounded border border-[#e3d7ba] bg-white/70 px-2 py-1.5 hover:border-[#a8945f]"
                  >
                    <div className="text-[13px] text-[#4a3b22]">{item.title}</div>
                    <div className="text-[11px] text-[#8a7f66]">{item.source_name || '来源未登记'}</div>
                  </Link>
                ))}
                <Link to="/resources" className="inline-block text-xs text-[#6b7a3a] underline">
                  打开资料目录 →
                </Link>
              </div>
            )}

            {panel === 'words' && (
              <div className="space-y-2">
                <textarea
                  value={text}
                  onChange={(event) => setText(event.target.value)}
                  rows={4}
                  placeholder="粘贴一段英文原文（如听力原文、阅读文章），自动提取生词并给出释义"
                  className="w-full rounded border border-[#d8c9a2] bg-white px-2 py-1 text-sm"
                />
                <button
                  type="button"
                  onClick={() => void extractWords()}
                  disabled={wordLoading || !text.trim()}
                  className="rounded bg-[#6b7a3a] px-3 py-1 text-xs font-semibold text-white disabled:opacity-50"
                >
                  {wordLoading ? '提炼中…' : '提炼生词'}
                </button>
                {wordError && <p className="text-xs text-red-700">{wordError}</p>}
                {words.map((word) => (
                  <div key={word.vocabulary_no} className="rounded border border-[#e3d7ba] bg-white/70 px-2 py-1.5">
                    <div className="flex items-center justify-between">
                      <div className="text-[13px] font-semibold text-[#4a3b22]">
                        {word.lemma}
                        {word.phonetic && <span className="ml-1 text-[11px] font-normal text-[#8a7f66]">{word.phonetic}</span>}
                      </div>
                      <button
                        type="button"
                        onClick={() => void toggleSave(word)}
                        aria-label={word.saved ? `取消收藏 ${word.lemma}` : `收藏 ${word.lemma}`}
                        className={word.saved ? 'text-amber-500' : 'text-[#b8a97f]'}
                      >
                        <Star className="h-4 w-4" fill={word.saved ? 'currentColor' : 'none'} />
                      </button>
                    </div>
                    <div className="text-[12px] text-[#5d5544]">
                      {(word.definitions || []).slice(0, 2).join('；') || '暂无释义'}
                    </div>
                  </div>
                ))}
                <Link to="/vocabulary/review" className="inline-flex items-center gap-1 text-xs text-[#6b7a3a] underline">
                  <BookMarked className="h-3 w-3" /> 去生词复习
                </Link>
              </div>
            )}
          </div>
        </aside>
      )}
    </>
  )
}
