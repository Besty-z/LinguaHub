import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import Card from '../components/Card'
import { t } from '../i18n'
import PlanForm from '../plans/PlanForm'
import { usePlanContext } from '../plans/context'

export default function PlanNewPage() {
  const navigate = useNavigate()
  const { createPlan } = usePlanContext()
  const [errorMsg, setErrorMsg] = useState<string | null>(null)

  async function handleSubmit(input: Parameters<typeof createPlan>[0]): Promise<void> {
    setErrorMsg(null)
    try {
      const plan = await createPlan(input)
      navigate(`/plans/${plan.planNo}`)
    } catch {
      setErrorMsg(t('plan.saveError'))
      throw new Error('create failed')
    }
  }

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-2xl font-bold text-gray-900">{t('plan.new.title')}</h1>
        <p className="mt-2 text-sm text-gray-500">{t('plan.newHint')}</p>
      </header>
      <Card>
        <PlanForm initial={{}} submitLabel={t('plan.submit')} onSubmit={handleSubmit} />
        {errorMsg && <p className="mt-4 text-sm text-red-500">{errorMsg}</p>}
      </Card>
    </div>
  )
}
