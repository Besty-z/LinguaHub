import { examScoreRange } from './mapper'
import type { ExamTrack, PlanInput } from './types'

const CN_DIGITS: Record<string, number> = {
  零: 0,
  〇: 0,
  一: 1,
  二: 2,
  两: 2,
  三: 3,
  四: 4,
  五: 5,
  六: 6,
  七: 7,
  八: 8,
  九: 9,
}
const CN_UNITS: Record<string, number> = { 十: 10, 百: 100, 千: 1000 }
const CN_NUMBER_RE = /[零〇一二两三四五六七八九十百千]+(?:点[零〇一二三四五六七八九]+)?/g

function cnNumberToArabic(segment: string): number {
  const [intPart = '', decimalPart] = segment.split('点')
  let section = 0
  let digit = 0
  for (const ch of intPart) {
    const d = CN_DIGITS[ch]
    if (d !== undefined) {
      digit = d
      continue
    }
    const unit = CN_UNITS[ch]
    if (unit === undefined) continue
    if (digit === 0) digit = 1
    section += digit * unit
    digit = 0
  }
  const base = section + digit
  if (!decimalPart) return base
  const decimals = [...decimalPart].map((ch) => CN_DIGITS[ch] ?? 0).join('')
  return Number(`${base}.${decimals}`)
}

function normalizeSpeech(raw: string): string {
  let text = raw.replace(/[０-９]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
  // 「一个半小时」「半小时」先换成分钟，避免中文数字转换后丢语义
  text = text.replace(/一个半(?:个)?小时/g, '90分钟')
  text = text.replace(/半(?:个)?小时/g, '30分钟')
  return text.replace(CN_NUMBER_RE, (match) => String(cnNumberToArabic(match)))
}

interface ExamHit {
  exam: ExamTrack
  index: number
}

function lastMatchIndex(text: string, source: string): number {
  const re = new RegExp(source, 'gi')
  let last = -1
  let match: RegExpExecArray | null
  while ((match = re.exec(text)) !== null) {
    last = match.index
    if (match[0].length === 0) re.lastIndex += 1
  }
  return last
}

function pickExam(text: string): ExamTrack | undefined {
  const hits: ExamHit[] = []
  const push = (exam: ExamTrack, source: string) => {
    const index = lastMatchIndex(text, source)
    if (index >= 0) hits.push({ exam, index })
  }
  push('IELTS', '雅思|ielts')
  push('CET6', '六级|cet[-_\\s]?6|6\\s*级')
  push('CET4', '四级|cet[-_\\s]?4|4\\s*级')
  if (hits.length === 0) return undefined
  if (hits.length === 1) return hits[0].exam

  // 「目前四级 450，目标六级 500」里离「考 / 目标」更近的那个才是要备考的
  const goals = [lastMatchIndex(text, '考'), lastMatchIndex(text, '目标')].filter((i) => i >= 0)
  const distance = (index: number) =>
    goals.length === 0 ? index : Math.min(...goals.map((goal) => Math.abs(goal - index)))
  const best = hits.reduce((a, b) => {
    const da = distance(a.index)
    const db = distance(b.index)
    if (da === db) return a.index >= b.index ? a : b
    return da < db ? a : b
  })
  return best.exam
}

function roundToStep(value: number, step: number): number {
  return Math.round(value / step) * step
}

function firstNumber(text: string, source: string): number | null {
  const match = new RegExp(source).exec(text)
  if (!match) return null
  const value = Number(match[1])
  return Number.isFinite(value) ? value : null
}

// 在「目标」后面那一小句里取分数：优先取带「分」的数字，否则取最后一个数字
function targetAfterKeyword(text: string, keyword: string): number | null {
  const index = text.lastIndexOf(keyword)
  if (index < 0) return null
  const clause = text
    .slice(index + keyword.length)
    .split(/[，。！？；;、\n]/)[0] ?? ''
  const score = /(\d+(?:\.\d+)?)\s*分(?!钟)/.exec(clause)
  if (score) return Number(score[1])
  const numbers = [...clause.matchAll(/(\d+(?:\.\d+)?)/g)].map((match) => Number(match[1]))
  return numbers.length > 0 ? numbers[numbers.length - 1] : null
}

export function parsePlanSpeech(raw: string): Partial<PlanInput> {
  const text = normalizeSpeech(raw)
  const fields: Partial<PlanInput> = {}

  const exam = pickExam(text)
  if (exam) fields.exam = exam
  const range = examScoreRange(exam ?? 'IELTS')

  const target =
    targetAfterKeyword(text, '目标') ??
    firstNumber(text, '考[^\\d]{0,4}(\\d+(?:\\.\\d+)?)\\s*分')
  if (target !== null && target >= range.min && target <= range.max) {
    fields.targetScore = roundToStep(target, range.step)
  }

  const hours = firstNumber(text, '(\\d+(?:\\.\\d+)?)\\s*个?\\s*小时')
  const minutes = firstNumber(text, '(\\d+)\\s*分钟')
  const daily = hours !== null ? hours * 60 : minutes
  if (daily !== null && daily >= 15 && daily <= 480) {
    fields.dailyMinutes = Math.round(daily)
  }

  const weeks =
    firstNumber(text, '(\\d+)\\s*个?\\s*(?:周|星期|礼拜)') ??
    (() => {
      const months = firstNumber(text, '(\\d+)\\s*个?\\s*月')
      return months === null ? null : months * 4
    })()
  if (weeks !== null && weeks >= 1 && weeks <= 52) {
    fields.weeks = Math.round(weeks)
  }

  // 起点直接从原话里取，保留「四级 450」这类中文写法
  const level = /(?:起点|目前|现在|当前)(?:水平|基础|分数)?(?:是|为|在)?\s*([^，。,.！!？?；;、]{1,16})/.exec(raw)
  if (level && level[1].trim()) fields.startLevel = level[1].trim()

  return fields
}

interface SpeechRecognitionResultLike {
  transcript: string
}

interface SpeechRecognitionEventLike {
  results: ArrayLike<ArrayLike<SpeechRecognitionResultLike>>
}

interface SpeechRecognitionLike {
  lang: string
  interimResults: boolean
  maxAlternatives: number
  start(): void
  onresult: ((event: SpeechRecognitionEventLike) => void) | null
  onerror: (() => void) | null
  onend: (() => void) | null
}

type RecognitionCtor = new () => SpeechRecognitionLike

interface VoiceHandlers {
  onResult: (transcript: string) => void
  onError: () => void
  onEnd: () => void
}

/** 开始一次中文语音听写；浏览器不支持时返回 false，由调用方提示手动填写 */
export function listenPlanSpeech(handlers: VoiceHandlers): boolean {
  const host = window as unknown as {
    SpeechRecognition?: RecognitionCtor
    webkitSpeechRecognition?: RecognitionCtor
  }
  const Ctor = host.SpeechRecognition ?? host.webkitSpeechRecognition
  if (!Ctor) return false

  const recognition = new Ctor()
  recognition.lang = 'zh-CN'
  recognition.interimResults = false
  recognition.maxAlternatives = 1
  recognition.onresult = (event) => {
    const transcript = event.results?.[0]?.[0]?.transcript?.trim()
    if (transcript) handlers.onResult(transcript)
    else handlers.onError()
  }
  recognition.onerror = () => handlers.onError()
  recognition.onend = () => handlers.onEnd()
  recognition.start()
  return true
}
