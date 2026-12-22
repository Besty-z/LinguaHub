import { useEffect, useState, type CSSProperties } from 'react'
import { Link } from 'react-router-dom'
import { examLabel } from '../plans/mapper'
import { usePlanContext } from '../plans/context'
import HomeEngagementWidget from '../components/HomeEngagementWidget'
import PetalBackdrop from '../components/PetalBackdrop'
import { useTheme } from '../theme/context'

interface Chip {
  text: string
  to: string
  x: number
  y: number
  align?: 'center' | 'right' | 'left'
}

// 圆环上每 30° 一个入口，自左下顺时针向上：单词 → 听力 → 阅读 → 写作 → 口语 → 生词 → 错题
const ARC_CHIPS: Chip[] = [
  { text: '单词查询', to: '/vocabulary/search', x: 43.4, y: 86.4 },
  { text: '听力精听', to: '/practice/listening', x: 28.9, y: 81.7 },
  { text: '阅读练习', to: '/practice/reading', x: 21.5, y: 74.3 },
  { text: '写作练习', to: '/practice/writing', x: 23.0, y: 66.1 },
  { text: '口语练习', to: '/practice/speaking', x: 33.1, y: 59.4 },
  { text: '生词复习', to: '/vocabulary/review', x: 49.1, y: 55.9 },
  { text: '错题复习', to: '/review/mistakes', x: 66.6, y: 56.7 },
]

// 树干右侧竖排：资料、进展、成绩
const SIDE_CHIPS: Chip[] = [
  { text: '情境闯关', to: '/journey', x: 94, y: 9, align: 'left' },
  { text: '学习资料', to: '/resources', x: 100, y: 18, align: 'left' },
  { text: '学习进展', to: '/progress', x: 106, y: 27, align: 'left' },
  { text: '外部成绩', to: '/exam-results', x: 100, y: 36, align: 'left' },
]

// 夜间整屏星空图下，右侧入口贴近参考图的位置
const NIGHT_SIDE_CHIPS: Chip[] = [
  { text: '情境闯关', to: '/journey', x: 68.5, y: 9, align: 'left' },
  { text: '学习资料', to: '/resources', x: 70, y: 18.5, align: 'left' },
  { text: '学习进展', to: '/progress', x: 72, y: 27, align: 'left' },
  { text: '外部成绩', to: '/exam-results', x: 72, y: 35.5, align: 'left' },
]

export default function HomePage() {
  const { overview, loading, completeTask, skipTask, postponeTask, refresh, trimToday } = usePlanContext()
  const { theme } = useTheme()
  const night = theme === 'dark'
  const [trimMsg, setTrimMsg] = useState('')
  const plan = overview?.currentPlan ?? null
  const tasks = overview?.todayTasks ?? []
  const overdue = overview?.overdueTasks ?? []
  const nextTask = overview?.nextTask ?? null
  const reviewHint = overview?.reviewHint ?? null
  const done = tasks.filter((task) => task.done).length
  const todayKey = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date())

  // 练习页提交后会回到首页，这里重新拉取以反映“自动完成任务”
  useEffect(() => {
    void refresh()
  }, [refresh])

  async function handleTrim() {
    const summary = await trimToday(10)
    setTrimMsg(
      summary.kept === 0
        ? '今天没有待做任务'
        : `已保留 ${summary.kept} 项${summary.postponed ? `，顺延 ${summary.postponed} 项` : ''}${summary.skipped ? `，跳过 ${summary.skipped} 项` : ''}`,
    )
  }

  const doneLabel = (task: (typeof tasks)[number]) => {
    if (!task.done) return ''
    if (task.achieved) return '已达标'
    return task.completionSource === 'practice' ? '已完成 · 待复习' : '已完成（手动）'
  }
  const doneColor = (task: (typeof tasks)[number]) => {
    if (!task.done) return '#a39a86'
    if (task.achieved) return '#5f7d3f'
    return task.completionSource === 'practice' ? '#a4603a' : '#9a8f77'
  }

  const chipStyle = (chip: Chip): CSSProperties => ({
    position: 'absolute',
    left: `${chip.x}%`,
    top: `${chip.y}%`,
    transform:
      chip.align === 'right' ? 'translate(-100%, -50%)' : chip.align === 'left' ? 'translate(0, -50%)' : 'translate(-50%, -50%)',
    whiteSpace: 'nowrap',
    fontFamily: 'Georgia, "Songti SC", serif',
    fontSize: 'clamp(11px, 0.95vw, 15px)',
    color: '#4a3b22',
    background: 'rgba(251,246,233,0.95)',
    border: '1px solid #d8c9a2',
    borderRadius: 2,
    padding: '4px 10px',
    lineHeight: 1.4,
    textDecoration: 'none',
    boxShadow: '0 1px 2px rgba(120,100,60,0.14)',
  })

  return (
    <>
      {/* 全屏背景：浅色为米纸渐变，夜间模式由样式表换成星空 */}
      <div
        className="home-night-backdrop"
        style={{ position: 'fixed', inset: 0, zIndex: 0 }}
      />

      {/* 居中的完整图鉴，标签按百分比落在图上 */}
      <div
        style={{
          position: 'fixed',
          inset: 0,
          zIndex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div
          className="home-tree-canvas"
          style={
            night
              ? { position: 'relative', width: '100vw', height: '100vh' }
              : { position: 'relative', height: '100%', aspectRatio: '1280 / 1824', maxWidth: '100%' }
          }
        >
          <img
            className="home-tree-art"
            src={night ? '/learning-tree-night.jpg' : '/learning-tree.jpg'}
            alt="英语学习树：树下土层圆环依次分布单词、技能与复习入口"
            style={
              night
                ? { width: '100%', height: '100%', objectFit: 'cover', display: 'block' }
                : {
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    display: 'block',
                    maskImage:
                      'linear-gradient(to right, transparent 0%, #000 5%, #000 95%, transparent 100%)',
                    WebkitMaskImage:
                      'linear-gradient(to right, transparent 0%, #000 5%, #000 95%, transparent 100%)',
                  }
            }
          />

          {/* 花瓣落在树图之上、文字与卡片之下 */}
          <PetalBackdrop mode="fixed" />

          <div
            className="home-tree-brand"
            style={{
              position: 'absolute',
              left: night ? '21.5vw' : 'calc(4% - 4cm)',
              top: night ? '7vh' : '8.5%',
              lineHeight: 1.25,
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
              <img
                src="/lingualogo.png"
                alt="英萃标志"
                style={{ height: 'clamp(40px, 4vw, 60px)', width: 'auto', display: 'block' }}
              />
              <div
                className="home-brand-name"
                style={{
                  fontFamily: 'Georgia, "Songti SC", serif',
                  fontSize: 'clamp(26px, 2.8vw, 42px)',
                  fontWeight: 600,
                  color: '#3f3a2b',
                  letterSpacing: '0.02em',
                }}
              >
                英萃
              </div>
            </div>
            <div
              className="home-brand-sub"
              style={{
                marginTop: 3,
                fontFamily: 'Georgia, "Songti SC", serif',
                fontSize: 'clamp(14px, 1.35vw, 21px)',
                letterSpacing: '0.22em',
                color: '#6b6350',
              }}
            >
              LinguaHub
            </div>
            <div
              style={{
                marginTop: 5,
                fontFamily: 'Georgia, "Songti SC", serif',
                fontSize: 'clamp(12px, 1vw, 16px)',
                color: '#6b6350',
              }}
            >
              词汇为根，技能成枝，复习与成绩结果
            </div>
          </div>

          {/* 树的左侧：竖排标语 */}
          <div
            className="home-slogan"
            style={{
              position: 'fixed',
              left: '4.5vw',
              top: 'calc(15vh + 3cm)',
              display: 'flex',
              flexDirection: 'row',
              gap: '0.35em',
              fontFamily: '"华文新魏", "STXinwei", "KaiTi", serif',
              fontSize: 'clamp(42px, 5.8vw, 84px)',
              lineHeight: 1.15,
              letterSpacing: '0.1em',
              color: '#3d4a26',
              textShadow: '0 1px 0 rgba(255,255,255,0.35)',
            }}
          >
            <span style={{ writingMode: 'vertical-rl' }}>学好英语</span>
            <span style={{ writingMode: 'vertical-rl', marginTop: '1em' }}>出类拔萃</span>
          </div>

          {/* 树右上方：学习计划 */}
          <div
            className="home-plan-card"
            style={{
              position: 'fixed',
              right: '1vw',
              top: '12vh',
              width: 'clamp(230px, 17vw, 270px)',
              minHeight: 'clamp(220px, 30vh, 300px)',
              // 右列下方还有自律浮层，这里限高滚动，避免互相压住
              maxHeight: 'calc(55.9vh - 12vh - 12px)',
              overflowY: 'auto',
              zIndex: 4,
              background: 'rgba(252,247,235,0.96)',
              border: '1px solid #d8c9a2',
              borderRadius: 2,
              padding: '12px 14px',
              lineHeight: 1.55,
              color: '#4a3b22',
              boxShadow: '0 2px 6px rgba(120,100,60,0.12)',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'baseline', justifyContent: 'space-between' }}>
              <span
                className="home-plan-title"
                style={{
                  fontFamily: 'Georgia, "Songti SC", serif',
                  fontSize: 'clamp(14px, 1.15vw, 17px)',
                  fontWeight: 600,
                }}
              >
                学习计划
              </span>
              <span className="home-plan-status" style={{ fontSize: 'clamp(10px, 0.8vw, 13px)', color: '#8a7a4e' }}>
                {loading ? '加载中…' : plan ? '进行中' : '未建立'}
              </span>
            </div>

            {plan ? (
              <div style={{ marginTop: 8, fontSize: 'clamp(10px, 0.85vw, 14px)' }}>
                <div className="home-plan-meta" style={{ color: '#8a7f66' }}>
                  {examLabel(plan.exam)} · 目标 {plan.targetScore} 分 · {plan.weeks} 周
                </div>

                {nextTask && (
                  <div
                    className="home-plan-next"
                    style={{
                      marginTop: 8,
                      padding: '7px 9px',
                      border: '1px solid #d8c9a2',
                      background: 'rgba(255,253,246,0.92)',
                      borderRadius: 2,
                    }}
                  >
                    <div
                      className="home-plan-eyebrow"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        color: '#8a7a4e',
                        fontSize: 'clamp(9px, 0.72vw, 11px)',
                        letterSpacing: '0.08em',
                      }}
                    >
                      <span>现在该做什么</span>
                      <span>
                        {nextTask.scheduledDate === todayKey
                          ? '今日安排'
                          : overdue.some((item) => item.id === nextTask.id)
                            ? '待补做'
                            : '下一步推荐'}
                      </span>
                    </div>
                    <div style={{ marginTop: 4, fontWeight: 600, color: '#3f3a2b' }}>
                      {nextTask.focus ?? nextTask.title}
                      {nextTask.minutes ? ` · 约 ${nextTask.minutes} 分钟` : ''}
                      {nextTask.done && (
                        <span
                          style={{
                            marginLeft: 6,
                            fontWeight: 400,
                            color: doneColor(nextTask),
                            fontSize: 'clamp(9px, 0.72vw, 11px)',
                          }}
                        >
                          {doneLabel(nextTask)}
                        </span>
                      )}
                    </div>
                    {nextTask.detail && (
                      <div style={{ marginTop: 2, color: '#4a3b22', lineHeight: 1.45 }}>
                        {nextTask.detail}
                      </div>
                    )}
                    {nextTask.reason && (
                      <div
                        style={{
                          marginTop: 4,
                          color: '#8a7a4e',
                          fontSize: 'clamp(9px, 0.75vw, 12px)',
                        }}
                      >
                        推荐原因：{nextTask.reason}
                      </div>
                    )}
                    {nextTask.completion && (
                      <div
                        style={{
                          marginTop: 2,
                          color: '#9a8f77',
                          fontSize: 'clamp(9px, 0.72vw, 11px)',
                        }}
                      >
                        完成条件：{nextTask.completion}
                      </div>
                    )}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
                      <Link
                        to={nextTask.href ?? '/practice/reading'}
                        className="home-task-action"
                        style={{
                          display: 'inline-block',
                          padding: '3px 10px',
                          border: '1px solid #b39a5f',
                          borderRadius: 2,
                          background: '#f3e9cf',
                          color: '#4a3b22',
                          textDecoration: 'none',
                          fontSize: 'clamp(10px, 0.78vw, 12px)',
                          pointerEvents: 'auto',
                        }}
                      >
                        {nextTask.actionLabel ?? '开始学习'} →
                      </Link>
                      {!nextTask.done && (
                        <button
                          type="button"
                          className="home-plan-ghost"
                          onClick={() => void completeTask(nextTask)}
                          title="做完后标记完成，计入进度"
                          style={{
                            padding: '3px 8px',
                            border: '1px solid #c9b98d',
                            borderRadius: 2,
                            background: 'transparent',
                            color: '#7a6234',
                            cursor: 'pointer',
                            fontSize: 'clamp(9px, 0.72vw, 11px)',
                            pointerEvents: 'auto',
                          }}
                        >
                          标记完成
                        </button>
                      )}
                    </div>
                  </div>
                )}

                {overdue.length > 0 && (
                  <div
                    style={{
                      marginTop: 10,
                      borderTop: '1px solid #e6dabd',
                      paddingTop: 8,
                    }}
                  >
                    <div
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        color: '#a4603a',
                        fontSize: 'clamp(10px, 0.78vw, 12px)',
                        letterSpacing: '0.08em',
                      }}
                    >
                      <span>待补做</span>
                      <span>{overdue.length} 项逾期</span>
                    </div>
                    <ul style={{ marginTop: 6, listStyle: 'none', padding: 0 }}>
                      {overdue.map((task) => (
                        <li
                          key={task.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '3px 0',
                            fontSize: 'clamp(9.5px, 0.76vw, 12px)',
                          }}
                        >
                          <span
                            style={{
                              flex: '1 1 auto',
                              minWidth: 0,
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              color: '#4a3b22',
                            }}
                            title={`${task.focus ?? task.title}（${task.scheduledDate ?? ''}）`}
                          >
                            {task.focus ?? task.title}
                            <span style={{ color: '#a08f6c' }}> · {task.scheduledDate}</span>
                          </span>
                          <button
                            type="button"
                            className="home-plan-ghost"
                            onClick={() => void postponeTask(task)}
                            title="把这项挪到今天"
                            style={{
                              flex: '0 0 auto',
                              padding: '1px 6px',
                              border: '1px solid #d8c9a2',
                              borderRadius: 2,
                              background: '#f3e9cf',
                              color: '#7a6234',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                              fontSize: 'clamp(9px, 0.72vw, 11px)',
                              pointerEvents: 'auto',
                            }}
                          >
                            顺延
                          </button>
                          <button
                            type="button"
                            className="home-plan-ghost"
                            onClick={() => {
                              const reason = window.prompt('跳过原因（可留空）', '时间不够')
                              if (reason === null) return
                              void skipTask(task, reason)
                            }}
                            title="跳过并记录原因"
                            style={{
                              flex: '0 0 auto',
                              padding: '1px 6px',
                              border: '1px solid #e2cdb0',
                              borderRadius: 2,
                              background: 'transparent',
                              color: '#9a6a44',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                              fontSize: 'clamp(9px, 0.72vw, 11px)',
                              pointerEvents: 'auto',
                            }}
                          >
                            跳过
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <div style={{ marginTop: 10, borderTop: '1px solid #e6dabd', paddingTop: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      color: '#8a7a4e',
                      fontSize: 'clamp(10px, 0.78vw, 12px)',
                      letterSpacing: '0.08em',
                    }}
                  >
                    <span>今日任务</span>
                    <span>
                      {done}/{tasks.length} 已完成
                    </span>
                  </div>
                  {reviewHint && (
                    <p
                      style={{
                        marginTop: 5,
                        color: '#a4603a',
                        fontSize: 'clamp(9px, 0.72vw, 11px)',
                        lineHeight: 1.4,
                      }}
                    >
                      {reviewHint}
                    </p>
                  )}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 5 }}>
                    <button
                      type="button"
                      className="home-plan-ghost"
                      onClick={() => void handleTrim()}
                      title="今天时间不够：保留最重要的一项，其余顺延"
                      style={{
                        padding: '1px 7px',
                        border: '1px solid #c9b98d',
                        borderRadius: 2,
                        background: 'transparent',
                        color: '#7a6234',
                        cursor: 'pointer',
                        fontSize: 'clamp(9px, 0.72vw, 11px)',
                        pointerEvents: 'auto',
                      }}
                    >
                      今天只有 10 分钟
                    </button>
                    {trimMsg && (
                      <span style={{ color: '#8a7a4e', fontSize: 'clamp(9px, 0.72vw, 11px)' }}>
                        {trimMsg}
                      </span>
                    )}
                  </div>
                  {tasks.length === 0 ? (
                    <p style={{ marginTop: 6, color: '#8a7f66', fontSize: 'clamp(10px, 0.78vw, 12px)' }}>
                      今天没有排期，先完成上面的推荐任务，也会计入进度。
                    </p>
                  ) : (
                    <ul style={{ marginTop: 6, listStyle: 'none', padding: 0 }}>
                      {tasks.slice(0, 3).map((task) => (
                        <li
                          key={task.id}
                          style={{
                            display: 'flex',
                            alignItems: 'center',
                            gap: 6,
                            padding: '2px 0',
                            fontSize: 'clamp(9.5px, 0.76vw, 12px)',
                          }}
                        >
                          <button
                            type="button"
                            onClick={() => {
                              if (!task.done) void completeTask(task)
                            }}
                            disabled={task.done}
                            aria-label={
                              task.done
                                ? `${task.focus ?? task.title} 已完成`
                                : `标记完成：${task.focus ?? task.title}`
                            }
                            title={task.done ? '已完成' : '标记完成'}
                            style={{
                              width: 11,
                              height: 11,
                              borderRadius: 9999,
                              border: `1px solid ${task.done ? '#7d8a5c' : '#c9b98d'}`,
                              background: task.done ? '#7d8a5c' : 'transparent',
                              flex: '0 0 auto',
                              padding: 0,
                              cursor: task.done ? 'default' : 'pointer',
                              pointerEvents: 'auto',
                            }}
                          />
                          <span
                            style={{
                              flex: '1 1 auto',
                              minWidth: 0,
                              color: task.done ? '#a39a86' : '#4a3b22',
                              textDecoration: task.done ? 'line-through' : 'none',
                            }}
                          >
                            {task.focus ?? task.title}
                            {task.minutes ? ` · ${task.minutes} 分钟` : ''}
                          </span>
                          {task.done ? (
                            <span style={{ color: doneColor(task), fontSize: 'clamp(9px, 0.72vw, 11px)' }}>
                              {doneLabel(task)}
                            </span>
                          ) : (
                            <Link
                              to={task.href ?? '/practice/reading'}
                              className="home-task-action"
                              style={{
                                flex: '0 0 auto',
                                padding: '1px 6px',
                                border: '1px solid #d8c9a2',
                                borderRadius: 2,
                                color: '#7a6234',
                                textDecoration: 'none',
                                whiteSpace: 'nowrap',
                                fontSize: 'clamp(9px, 0.72vw, 11px)',
                                pointerEvents: 'auto',
                              }}
                            >
                              {task.actionLabel ?? '开始学习'}
                            </Link>
                          )}
                        </li>
                      ))}
                      {tasks.length > 3 && (
                        <li style={{ marginTop: 2, color: '#a08f6c', fontSize: 'clamp(9px, 0.72vw, 11px)' }}>
                          还有 {tasks.length - 3} 项…
                        </li>
                      )}
                    </ul>
                  )}
                </div>
                <Link
                  to={`/plans/${plan.planNo}`}
                  className="home-plan-link"
                  style={{
                    display: 'inline-block',
                    marginTop: 8,
                    fontSize: 'clamp(10px, 0.8vw, 12px)',
                    color: '#7a6234',
                    textDecoration: 'underline',
                    pointerEvents: 'auto',
                  }}
                >
                  查看计划详情 →
                </Link>
              </div>
            ) : (
              <div style={{ marginTop: 8, fontSize: 'clamp(10px, 0.82vw, 13px)' }}>
                <p style={{ color: '#8a7f66' }}>还没有学习计划，先确定考试方向与目标分数。</p>
                <Link
                  to="/plans/new"
                  className="home-task-action"
                  style={{
                    display: 'inline-block',
                    marginTop: 8,
                    padding: '4px 10px',
                    border: '1px solid #b39a5f',
                    borderRadius: 2,
                    color: '#4a3b22',
                    textDecoration: 'none',
                  }}
                >
                  新建学习计划
                </Link>

                <div style={{ marginTop: 10, borderTop: '1px solid #e6dabd', paddingTop: 8 }}>
                  <div
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      color: '#8a7a4e',
                      fontSize: 'clamp(10px, 0.78vw, 12px)',
                      letterSpacing: '0.08em',
                    }}
                  >
                    <span>今日计划</span>
                    <span>未安排</span>
                  </div>
                  <p style={{ marginTop: 6, color: '#8a7f66', fontSize: 'clamp(10px, 0.78vw, 12px)' }}>
                    计划建立后，这里会列出今天的练习与复习任务。
                  </p>
                </div>
              </div>
            )}
          </div>

          {night && (
            <svg
              className="home-side-links"
              viewBox="0 0 100 100"
              preserveAspectRatio="none"
              aria-hidden="true"
            >
              <path d="M56 31 C62 24 65 15 67.2 9.8" />
              <path d="M59 37 C64 31 67.5 24 68.8 19.3" />
              <path d="M62 43 C67 38 70.5 32 71 27.8" />
              <path d="M64 49 C68 45 70.8 40 71 36.2" />
            </svg>
          )}

          {[...ARC_CHIPS, ...(night ? NIGHT_SIDE_CHIPS : SIDE_CHIPS)].map((chip) => (
            <Link
              key={chip.text}
              to={chip.to}
              className={`home-chip home-tree-chip${chip.align === 'left' ? ' home-tree-chip--side' : ''}`}
              style={{ ...chipStyle(chip), pointerEvents: 'auto' }}
              title={chip.text}
            >
              {chip.text}
            </Link>
          ))}
        </div>
      </div>
      <HomeEngagementWidget />
    </>
  )
}
