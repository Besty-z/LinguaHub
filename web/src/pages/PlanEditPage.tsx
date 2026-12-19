import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import Card from '../components/Card'
import { t } from '../i18n'
import { getPlanApi } from '../plans/api'
import PlanForm from '../plans/PlanForm'
import { usePlanContext } from '../plans/context'
import type { Plan, PlanInput } from '../plans/types'

export default function PlanEditPage() {
  const { planNo } = useParams<{ planNo: string }>()
  const navigate = useNavigate()
  const { updatePlan } = usePlanContext()

  const [plan, setPlan] = useState<Plan | null>(null)
  const [loading, setLoading] = useState(true)
  const [notFound, setNotFound] = useState(false)
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  useEffect(() => {
    let active = true
    async function run() {
      if (!planNo) return
      setLoading(true)
      try {
        const p = await getPlanApi().get(planNo)
        if (!active) return
        if (!p) setNotFound(true)
        else setPlan(p)
      } finally {
        if (active) setLoading(false)
      }
    }
    run()
    return () => {
      active = false
    }
  }, [planNo])

  if (loading) {
    return (
      <div className="py-20 text-center text-gray-500">
        <div className="mb-3 inline-block h-6 w-6 animate-spin rounded-full border-2 border-brand-500 border-t-transparent" />
        <div>{t('plan.loading')}</div>
      </div>
    )
  }

  if (notFound || !plan || !planNo) {
    return (
      <div className="py-20 text-center text-gray-500">
        <p>{t('plan.notFound')}</p>
        <Link to="/" className="btn-primary mt-4 inline-block text-sm">
          {t('plan.back')}
        </Link>
      </div>
    )
  }

  const planId = planNo as string

  async function handleSubmit(input: PlanInput): Promise<void> {
    setErrorMsg(null)
    try {
      const result = await updatePlan(planId, input)
      if (!result) {
        setErrorMsg(t('plan.saveError'))
        throw new Error('update failed')
      }
      navigate(`/plans/${planId}`)
    } catch {
      setErrorMsg(t('plan.saveError'))
      throw new Error('update failed')
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-gray-900">{t('plan.edit.title')}</h1>
      </header>
      <Card>
        <PlanForm initial={plan} submitLabel={t('plan.submit')} onSubmit={handleSubmit} />
        {errorMsg && <p className="mt-4 text-sm text-red-500">{errorMsg}</p>}
      </Card>
    </div>
  )
}
