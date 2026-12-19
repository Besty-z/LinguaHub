import { useState } from 'react'
import { t } from '../i18n'
import { EXAM_TRACKS, examLabel, examScoreRange } from './mapper'
import type { ExamTrack, PlanInput } from './types'
import { hasErrors, validatePlanInput, type PlanErrors } from './validation'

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

  const range = examScoreRange(form.exam)

  function setField<K extends keyof PlanInput>(key: K, value: PlanInput[K]): void {
    setForm((prev) => ({ ...prev, [key]: value }))
    setErrors((prev) => ({ ...prev, [key]: undefined }))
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
      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700">{t('plan.exam')}</label>
        <div className="grid grid-cols-3 gap-3">
          {EXAM_TRACKS.map((exam) => {
            const selected = form.exam === exam
            return (
              <button
                key={exam}
                type="button"
                onClick={() => setField('exam', exam)}
                className={
                  'rounded-xl border p-4 text-center text-sm font-medium transition ' +
                  (selected
                    ? 'border-brand-500 bg-brand-50 text-brand-700 shadow-sm'
                    : 'border-gray-200 bg-white text-gray-600 hover:border-brand-300')
                }
              >
                {examLabel(exam)}
              </button>
            )
          })}
        </div>
        <p className="mt-1 text-xs text-gray-500">{t('plan.examHint')}</p>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700">{t('plan.startLevel')}</label>
        <input
          type="text"
          className="input"
          value={form.startLevel}
          placeholder="例如：CET-4 500 / 雅思 5.5"
          onChange={(e) => setField('startLevel', e.target.value)}
        />
        {errors.startLevel && <p className="mt-1 text-xs text-red-500">{errors.startLevel}</p>}
        <p className="mt-1 text-xs text-gray-500">{t('plan.startLevelHint')}</p>
      </div>

      <div>
        <label className="mb-2 block text-sm font-medium text-gray-700">
          {t('plan.targetScore')}（量尺 {range.min} - {range.max}，步长 {range.step}）
        </label>
        <input
          type="number"
          className="input"
          min={range.min}
          max={range.max}
          step={range.step}
          value={form.targetScore}
          onChange={(e) => setField('targetScore', Number(e.target.value))}
        />
        {errors.targetScore && <p className="mt-1 text-xs text-red-500">{errors.targetScore}</p>}
        <p className="mt-1 text-xs text-gray-500">{t('plan.targetScoreHint')}</p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">{t('plan.weeks')}</label>
          <input
            type="number"
            className="input"
            min={1}
            max={52}
            value={form.weeks}
            onChange={(e) => setField('weeks', Number(e.target.value))}
          />
          {errors.weeks && <p className="mt-1 text-xs text-red-500">{errors.weeks}</p>}
          <p className="mt-1 text-xs text-gray-500">{t('plan.weeksHint')}</p>
        </div>
        <div>
          <label className="mb-2 block text-sm font-medium text-gray-700">{t('plan.dailyMinutes')}</label>
          <input
            type="number"
            className="input"
            min={15}
            max={480}
            value={form.dailyMinutes}
            onChange={(e) => setField('dailyMinutes', Number(e.target.value))}
          />
          {errors.dailyMinutes && <p className="mt-1 text-xs text-red-500">{errors.dailyMinutes}</p>}
        </div>
      </div>

      <div className="pt-2">
        <button type="submit" disabled={submitting} className="btn-primary">
          {submitting ? `${t('plan.submit')}中…` : submitLabel}
        </button>
      </div>
    </form>
  )
}

export type { ExamTrack }
