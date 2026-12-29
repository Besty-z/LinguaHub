import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { X } from 'lucide-react'

import PlanForm from '../plans/PlanForm'
import { usePlanContext } from '../plans/context'
import { examLabel, planStatusLabel, skillLabel } from '../plans/mapper'
import type { PlanInput } from '../plans/types'

/** 登录进入首页后居中弹出的计划浮层：没有计划时先设置计划，有计划时直接展示计划内容。 */
export default function PlanStartDialog({ onClose }: { onClose: () => void }) {
  const { overview, loading, createPlan } = usePlanContext()
  const [errorMsg, setErrorMsg] = useState('')
  const plan = overview?.currentPlan ?? null
  const tasks = overview?.todayTasks ?? []
  const pending = tasks.filter((task) => !task.done).length

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  async function handleSubmit(input: PlanInput): Promise<void> {
    setErrorMsg('')
    try {
      await createPlan(input)
    } catch {
      setErrorMsg('计划保存失败，请稍后再试')
    }
  }

  return (
    <div className="lh-dialog-mask" role="presentation" onClick={onClose}>
      <div
        className="lh-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="lh-plan-dialog-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="lh-dialog-head">
          <div>
            <h2 id="lh-plan-dialog-title" className="lh-dialog-title">
              {plan ? '我的学习计划' : '设置学习计划'}
            </h2>
            <p className="lh-dialog-sub">
              {plan
                ? '每次打开都会先显示这份计划；要增删内容或换目标，进计划详情调整。'
                : '先定考试方向、目标分数和周期，之后每天学什么由计划自动安排。'}
            </p>
          </div>
          <button type="button" className="lh-dialog-close" aria-label="关闭计划浮层" onClick={onClose}>
            <X className="h-4 w-4" />
          </button>
        </div>

        {loading && !overview && <p className="lh-dialog-sub lh-dialog-block">正在读取你的计划…</p>}

        {!plan && overview && (
          <div className="lh-dialog-block">
            <PlanForm initial={{}} submitLabel="保存并开始学习" onSubmit={handleSubmit} />
            {errorMsg && (
              <p role="alert" className="lh-dialog-error">
                {errorMsg}
              </p>
            )}
          </div>
        )}

        {plan && (
          <>
            <dl className="lh-dialog-grid">
              <div className="lh-dialog-item">
                <dt>考试方向</dt>
                <dd>{examLabel(plan.exam)}</dd>
              </div>
              <div className="lh-dialog-item">
                <dt>目标分数</dt>
                <dd>{plan.targetScore} 分</dd>
              </div>
              <div className="lh-dialog-item">
                <dt>备考周期</dt>
                <dd>{plan.weeks} 周</dd>
              </div>
              <div className="lh-dialog-item">
                <dt>每日学习</dt>
                <dd>{plan.dailyMinutes} 分钟</dd>
              </div>
              <div className="lh-dialog-item">
                <dt>计划编号</dt>
                <dd>{plan.planNo}</dd>
              </div>
              <div className="lh-dialog-item">
                <dt>状态</dt>
                <dd>{planStatusLabel(plan.status)}</dd>
              </div>
            </dl>

            <div className="lh-dialog-section">
              <span>今日安排</span>
              <span>{tasks.length === 0 ? '暂无' : `已完成 ${tasks.length - pending}/${tasks.length}`}</span>
            </div>
            <ul className="lh-dialog-tasks">
              {tasks.map((task) => (
                <li key={task.id} className="lh-dialog-task">
                  <span className={task.done ? 'lh-dialog-task-done' : ''}>{task.focus ?? task.title}</span>
                  <span className="lh-dialog-task-meta">
                    {skillLabel(task.skill)}
                    {task.done ? ' · 已完成' : ''}
                  </span>
                </li>
              ))}
              {tasks.length === 0 && (
                <li className="lh-dialog-task">
                  <span>今天还没有安排，可以进计划详情添加学习内容。</span>
                </li>
              )}
            </ul>

            <div className="lh-dialog-actions">
              <Link className="lh-dialog-primary" to={`/plans/${plan.planNo}`} onClick={onClose}>
                查看完整计划
              </Link>
              <button type="button" className="lh-dialog-secondary" onClick={onClose}>
                关闭
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
