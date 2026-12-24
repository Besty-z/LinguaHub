import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowUp, Maximize2, MessageCircle, MessageSquarePlus, Mic, X } from 'lucide-react'

import { api, streamPost } from '../api/client'
import AiAssistantAvatar from './AiAssistantAvatar'
import MarkdownContent from './MarkdownContent'
import './../pages/ai-assistant.css'

type Turn = { speaker: 'learner' | 'assistant'; content: string }

const QUICK_QUESTIONS = ['这句话用英语怎么说：我正在准备考试', '帮我解释一下虚拟语气', '用英语聊聊我的周末计划']

function cleanMarkdown(markdown: string): string {
  return markdown.replace(/^```(?:markdown|md)?\s*|\s*```$/gi, '').trim()
}

// 全站悬浮的 AI 助手：随时问一句，不打断当前页面
export default function AiAssistantWidget() {
  const [open, setOpen] = useState(false)
  const [turns, setTurns] = useState<Turn[]>([])
  const [draft, setDraft] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [listening, setListening] = useState(false)
  const sessionRef = useRef<string | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)
  const recognitionRef = useRef<{ stop: () => void; abort: () => void } | null>(null)

  useEffect(() => {
    if (!open) return
    const node = listRef.current
    if (node) node.scrollTop = node.scrollHeight
  }, [open, turns])

  useEffect(() => {
    return () => recognitionRef.current?.abort()
  }, [])

  const send = async (message?: string) => {
    const content = (message ?? draft).trim()
    if (!content || busy) return
    setBusy(true)
    setError('')
    setDraft('')
    setTurns((items) => [...items, { speaker: 'learner', content }, { speaker: 'assistant', content: '' }])

    let responseText = ''
    let lastPaint = 0
    const paint = () => {
      setTurns((items) =>
        items.map((turn, index) =>
          index === items.length - 1 ? { ...turn, content: responseText } : turn,
        ),
      )
    }

    try {
      let sessionNo = sessionRef.current
      if (!sessionNo) {
        const created = await api.post<{ session_no: string }>('/api/speaking/sessions', {
          scenario_code: 'free',
          topic: null,
          exam_track: null,
          difficulty: 'intermediate',
        })
        sessionNo = created.session_no
        sessionRef.current = sessionNo
      }
      await streamPost(
        `/api/speaking/sessions/${sessionNo}/turns`,
        { content, input_source: 'text', response_mode: 'agent', regenerate: false },
        (chunk) => {
          responseText += chunk
          if (Date.now() - lastPaint >= 60) {
            paint()
            lastPaint = Date.now()
          }
        },
      )
      setTurns((items) =>
        items.map((turn, index) =>
          index === items.length - 1 ? { ...turn, content: cleanMarkdown(responseText) } : turn,
        ),
      )
    } catch (reason) {
      setTurns((items) =>
        items[items.length - 1]?.speaker === 'assistant' && !items[items.length - 1].content
          ? items.slice(0, -1)
          : items,
      )
      setDraft(content)
      setError(reason instanceof Error ? reason.message : '发送失败，请重试')
    } finally {
      setBusy(false)
    }
  }

  const toggleListening = () => {
    if (listening) {
      recognitionRef.current?.stop()
      return
    }
    const ctor =
      (window as unknown as { SpeechRecognition?: unknown }).SpeechRecognition ||
      (window as unknown as { webkitSpeechRecognition?: unknown }).webkitSpeechRecognition
    if (!ctor) {
      setError('当前浏览器不支持语音识别，请直接输入文字')
      return
    }
    const recognition = new (ctor as new () => {
      lang: string
      interimResults: boolean
      continuous: boolean
      start: () => void
      stop: () => void
      abort: () => void
      onresult: ((event: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null
      onerror: (() => void) | null
      onend: (() => void) | null
    })()
    recognition.lang = 'zh-CN'
    recognition.interimResults = false
    recognition.continuous = false
    recognition.onresult = (event) => {
      let text = ''
      for (let index = 0; index < event.results.length; index += 1) {
        const alternative = event.results[index]?.[0]
        if (alternative?.transcript) text += alternative.transcript
      }
      const trimmed = text.trim()
      if (trimmed) setDraft((current) => (current.trim() ? `${current.trim()} ${trimmed}` : trimmed))
      else setError('没有听清，请再说一次或直接输入文字')
    }
    recognition.onerror = () => {
      setListening(false)
      setError('语音识别中断，请重试或直接输入文字')
    }
    recognition.onend = () => setListening(false)
    recognitionRef.current = recognition
    recognition.start()
    setError('')
    setListening(true)
  }

  const startNewConversation = () => {
    if (busy) return
    sessionRef.current = null
    setTurns([])
    setDraft('')
    setError('')
  }

  return (
    <>
      {open && (
        <section
          className="ai-assistant-widget ai-assistant-surface fixed bottom-36 right-4 z-40 flex h-[min(70vh,540px)] w-[min(92vw,380px)] flex-col overflow-hidden rounded-2xl shadow-2xl sm:bottom-24 sm:right-5"
          aria-label="AI 助手悬浮窗"
        >
          <header className="flex items-center gap-2 border-b border-[var(--assistant-line)] px-3 py-2.5">
            <AiAssistantAvatar />
            <div className="min-w-0 flex-1">
              <p className="mb-0 text-sm font-semibold">AI 助手</p>
              <p className="ai-assistant-muted mb-0 text-[11px]">随时问一句，不打断当前页面</p>
            </div>
            <button
              type="button"
              className="ai-assistant-muted rounded-lg p-1.5 hover:bg-black/5"
              onClick={startNewConversation}
              disabled={busy || turns.length === 0}
              aria-label="新对话"
              title="新对话"
            >
              <MessageSquarePlus className="h-4 w-4" />
            </button>
            <Link
              to="/practice/speaking/ai"
              className="ai-assistant-muted rounded-lg p-1.5 hover:bg-black/5"
              aria-label="打开完整 AI 助手页面"
              title="打开完整页面"
            >
              <Maximize2 className="h-4 w-4" />
            </Link>
            <button
              type="button"
              className="ai-assistant-muted rounded-lg p-1.5 hover:bg-black/5"
              onClick={() => setOpen(false)}
              aria-label="收起 AI 助手"
              title="收起"
            >
              <X className="h-4 w-4" />
            </button>
          </header>

          <div ref={listRef} className="flex-1 space-y-3 overflow-y-auto px-3 py-3" aria-live="polite">
            {turns.length === 0 && (
              <div className="px-1 py-2 text-center">
                <p className="ai-assistant-muted mb-2 mt-1 text-xs leading-5">
                  可以问我单词、语法、翻译，或直接用英语聊天。
                </p>
                <div className="space-y-2">
                  {QUICK_QUESTIONS.map((question) => (
                    <button
                      key={question}
                      type="button"
                      onClick={() => void send(question)}
                      className="block w-full rounded-xl border border-[var(--assistant-line)] px-3 py-2 text-left text-xs transition hover:border-[#94ae87] hover:bg-[#f4f6ef]"
                    >
                      {question}
                    </button>
                  ))}
                </div>
              </div>
            )}
            {turns.map((turn, index) => (
              <article
                key={`${turn.speaker}-${index}`}
                className={`flex items-start gap-2 ${turn.speaker === 'learner' ? 'justify-end' : 'justify-start'}`}
              >
                {turn.speaker === 'assistant' && <AiAssistantAvatar />}
                <div
                  className={`ai-assistant-message max-w-[86%] rounded-2xl px-3 py-2 text-sm ${
                    turn.speaker === 'learner' ? 'ai-assistant-message--learner' : ''
                  }`}
                >
                  {turn.content ? (
                    <MarkdownContent content={turn.content} />
                  ) : (
                    <p className="ai-assistant-muted mb-0 text-xs" role="status">
                      正在思考并生成回复…
                    </p>
                  )}
                </div>
              </article>
            ))}
          </div>

          {error && (
            <p role="alert" className="mx-3 mb-2 rounded-lg border border-red-200 bg-red-50 px-2 py-1.5 text-xs text-red-700">
              {error}
            </p>
          )}

          <div className="border-t border-[var(--assistant-line)] p-2.5">
            <div className="ai-assistant-composer rounded-xl p-1.5">
              <label className="sr-only" htmlFor="ai-assistant-widget-message">
                输入中文或英文消息
              </label>
              <textarea
                id="ai-assistant-widget-message"
                className="block max-h-28 min-h-[44px] w-full border-0 bg-transparent px-2 py-1.5 text-sm outline-none"
                rows={2}
                maxLength={800}
                value={draft}
                disabled={busy}
                onChange={(event) => setDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                    event.preventDefault()
                    void send()
                  }
                }}
                placeholder="问点什么，Enter 发送…"
              />
              <div className="flex items-center justify-between gap-2 px-1">
                <button
                  type="button"
                  className={`inline-flex items-center gap-1 rounded-lg px-2 py-1.5 text-xs ${
                    listening ? 'bg-red-100 text-red-700' : 'text-[#587650] hover:bg-[#edf2e9]'
                  }`}
                  onClick={toggleListening}
                  disabled={busy}
                  aria-label={listening ? '停止语音输入' : '语音输入'}
                >
                  <Mic className="h-3.5 w-3.5" />
                  {listening ? '正在听…' : '语音'}
                </button>
                <button
                  type="button"
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#66875e] text-white transition hover:bg-[#55744e] disabled:cursor-not-allowed disabled:opacity-40"
                  onClick={() => void send()}
                  disabled={busy || !draft.trim()}
                  aria-label="发送消息"
                >
                  {busy ? <span aria-hidden="true" className="text-xs">…</span> : <ArrowUp className="h-4 w-4" />}
                </button>
              </div>
            </div>
          </div>
        </section>
      )}

      <button
        type="button"
        className="fixed bottom-20 right-4 z-40 inline-flex items-center gap-2 rounded-full bg-[#66875e] px-4 py-3 text-sm font-semibold text-white shadow-lg transition hover:bg-[#55744e] sm:bottom-5 sm:right-5"
        onClick={() => setOpen((value) => !value)}
        aria-label={open ? '收起 AI 助手' : '打开 AI 助手'}
        aria-expanded={open}
      >
        <MessageCircle className="h-5 w-5" />
        <span>AI 助手</span>
      </button>
    </>
  )
}
