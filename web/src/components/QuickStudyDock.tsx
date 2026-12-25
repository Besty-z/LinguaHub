import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { ArrowLeft, ClipboardList, Home } from 'lucide-react'
import { usePlanContext } from '../plans/context'

// 登录/注册类页面不作为「返回学习」的回退目标
const AUTH_PATHS = ['/login', '/register', '/forgot-password']

// 左下角固定快捷操作：返回到上一个学习页 / 打开当前学习计划
export default function QuickStudyDock() {
  const location = useLocation()
  const navigate = useNavigate()
  const { overview } = usePlanContext()
  const planNo = overview?.currentPlan?.planNo ?? null

  const lastPathRef = useRef(location.pathname)
  const prevPathRef = useRef<string | null>(null)
  useEffect(() => {
    if (location.pathname !== lastPathRef.current) {
      prevPathRef.current = lastPathRef.current
      lastPathRef.current = location.pathname
    }
  }, [location.pathname])

  const backToLearning = () => {
    const prev = prevPathRef.current
    if (prev && prev !== location.pathname && !AUTH_PATHS.includes(prev)) {
      navigate(prev)
      return
    }
    if (window.history.length > 1) {
      navigate(-1)
      return
    }
    navigate('/')
  }

  const openPlan = () => navigate(planNo ? `/plans/${planNo}` : '/plans/new')
  // 已在首页时无需「返回首页」
  const isHome = location.pathname === '/'

  return (
    <div className="lh-quick-dock">
      {!isHome && (
        <button type="button" className="lh-quick-btn" onClick={() => navigate('/')}>
          <Home className="lh-quick-icon" />
          返回首页
        </button>
      )}
      <button type="button" className="lh-quick-btn" onClick={backToLearning}>
        <ArrowLeft className="lh-quick-icon" />
        返回学习
      </button>
      <button type="button" className="lh-quick-btn lh-quick-btn--primary" onClick={openPlan}>
        <ClipboardList className="lh-quick-icon" />
        查看计划
      </button>
    </div>
  )
}
