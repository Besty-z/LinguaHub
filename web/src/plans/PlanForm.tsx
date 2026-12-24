import { useState } from 'react'
import { Mic } from 'lucide-react'
import { t } from '../i18n'
import { EXAM_TRACKS, examLabel, examScoreRange } from './mapper'
import type { ExamTrack, PlanInput } from './types'
import { hasErrors, validatePlanInput, type PlanErrors } from './validation'
import { listenPlanSpeech, parsePlanSpeech } from './voice'
import { Button } from '../components/ui/button'
import { Input } from '../components/ui/input'
import { Label } from '../components/ui/label'

interface PlanFormProps {
  initial?: Partial<PlanInput>
  submitLabel: string
  onSubmit: (input: PlanInput) => Promise<void>
}

const defaultInput: PlanInput = {
  exam: 'IELTS',
  startLevel: '',
  targetScore: 0,
  weeks: 8,
  dailyMinutes: 60,
}

export default function PlanForm({ initial, submitLabel, onSubmit }: PlanFormProps) {
  const [form, setForm] = useState<PlanInput>({ ...defaultInput, ...initial })
  const [errors, setErrors] = useState<PlanErrors>({})
  const [submitting, setSubmitting] = useState(false)
  const [listening, setListening] = useState(false)
  const [heard, setHeard] = useState('')
  const [voiceMsg, setVoiceMsg] = useState('')

  const range = examScoreRange(form.exam)

  function setField<K extends keyof PlanInput>(key: K, value: PlanInput[K]): void {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
  }

  function startVoice(): void {
    setVoiceMsg('')
    setHeard('')
    setListening(true)
    const started = listenPlanSpeech({
      onResult: (transcript) => {
        setHeard(transcript)
        const parsed = parsePlanSpeech(transcript)
        setForm((prev) => ({ ...prev, ...parsed }))
        setErrors({})
      },
      onError: () => setVoiceMsg(t('plan.voiceError')),
      onEnd: () => setListening(false),
    })
    if (!started) {
      setListening(false)
      setVoiceMsg(t('plan.voiceUnsupported'))
    }
  }

  async function handleSubmit(e: React.FormEvent): Promise<void> {
    e.preventDefault()
    const result = validatePlanInput(form)
    if (hasErrors(result)) {
      setErrors(result)
      return
    }
    setSubmitting(true)
    try {
      await onSubmit(form)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="rounded-xl border border-dashed border-brand-300 bg-brand-50/40 p-4">
        <div className="flex flex-wrap items-center gap-3">
          <Button
            type="button"
            variant="outline"
            onClick={startVoice}
            disabled={listening}
            aria-pressed={listening}
          >
            <Mic size={14} />
            {listening ? t('plan.voiceListening') : t('plan.voiceInput')}
          </Button>
          <span className="text-xs text-gray-500">{t('plan.voiceHint')}</span>
        </div>
        {heard && (
          <p className="mt-2 text-xs text-gray-600">
            {t('plan.voiceHeard')}「{heard}」
          </p>
        )}
        {voiceMsg && (
          <p role="status" className="mt-2 text-xs text-amber-600">
            {voiceMsg}
          </p>
        )}
      </div>

      <div>
        <Label className="mb-2 block">{t('plan.exam')}</Label>
        <div className="grid grid-cols-3 gap-3">
          {EXAM_TRACKS.map((exam) => {
            const selected = form.exam === exam
            return (
              <Button
                key={exam}
                type="button"
                variant={selected ? 'secondary' : 'outline'}
                onClick={() => setField('exam', exam)}
                aria-pressed={selected}
                className={
                  'h-auto min-h-14 rounded-xl p-4 text-center ' +
                  (selected ? 'border-brand-500 shadow-sm' : 'text-gray-600 hover:border-brand-300')
                }
              >
                {examLabel(exam)}
              </Button>
            )
          })}
        </div>
        <p className="mt-1 text-xs text-gray-500">{t('plan.examHint')}</p>
      </div>

      <div>
        <Label htmlFor="plan-start-level" className="mb-2 block">{t('plan.startLevel')}</Label>
        <Input
          id="plan-start-level"
          type="text"
          value={form.startLevel}
          placeholder="例如：CET-4 500 / 雅思 5.5"
          onChange={(e) => setField('startLevel', e.target.value)}
          aria-invalid={Boolean(errors.startLevel)}
          aria-describedby={errors.startLevel ? 'plan-start-level-error' : undefined}
        />
        {errors.startLevel && <p id="plan-start-level-error" role="alert" className="mt-1 text-xs text-red-600">{errors.startLevel}</p>}
        <p className="mt-1 text-xs text-gray-500">{t('plan.startLevelHint')}</p>
      </div>

      <div>
        <Label htmlFor="plan-target-score" className="mb-2 block">
          {t('plan.targetScore')}（量尺 {range.min} - {range.max}，步长 {range.step}）
        </Label>
        <Input
          id="plan-target-score"
          type="number"
          min={range.min}
          max={range.max}
          step={range.step}
          value={form.targetScore}
          onChange={(e) => setField('targetScore', Number(e.target.value))}
          aria-invalid={Boolean(errors.targetScore)}
          aria-describedby={errors.targetScore ? 'plan-target-score-error' : undefined}
        />
        {errors.targetScore && <p id="plan-target-score-error" role="alert" className="mt-1 text-xs text-red-600">{errors.targetScore}</p>}
        <p className="mt-1 text-xs text-gray-500">{t('plan.targetScoreHint')}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <Label htmlFor="plan-weeks" className="mb-2 block">{t('plan.weeks')}</Label>
          <Input
            id="plan-weeks"
            type="number"
            min={1}
            max={52}
            value={form.weeks}
            onChange={(e) => setField('weeks', Number(e.target.value))}
            aria-invalid={Boolean(errors.weeks)}
            aria-describedby={errors.weeks ? 'plan-weeks-error' : undefined}
          />
          {errors.weeks && <p id="plan-weeks-error" role="alert" className="mt-1 text-xs text-red-600">{errors.weeks}</p>}
          <p className="mt-1 text-xs text-gray-500">{t('plan.weeksHint')}</p>
        </div>
        <div>
          <Label htmlFor="plan-daily-minutes" className="mb-2 block">{t('plan.dailyMinutes')}</Label>
          <Input
            id="plan-daily-minutes"
            type="number"
            min={15}
            max={480}
            value={form.dailyMinutes}
            onChange={(e) => setField('dailyMinutes', Number(e.target.value))}
            aria-invalid={Boolean(errors.dailyMinutes)}
            aria-describedby={errors.dailyMinutes ? 'plan-daily-minutes-error' : undefined}
          />
          {errors.dailyMinutes && <p id="plan-daily-minutes-error" role="alert" className="mt-1 text-xs text-red-600">{errors.dailyMinutes}</p>}
        </div>
      </div>

      <div className="pt-2">
        <Button type="submit" disabled={submitting}>
          {submitting ? `${t('plan.submit')}中…` : submitLabel}
        </Button>
      </div>
    </form>
  )
}

export type { ExamTrack }
