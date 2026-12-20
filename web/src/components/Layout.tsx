import { Navigate, NavLink, Outlet, useNavigate } from 'react-router-dom'
import {
  BookOpen,
  BookMarked,
  BrainCircuit,
  CircleAlert,
  FileLineChart,
  FolderOpen,
  GraduationCap,
  Headphones,
  Layers,
  Plus,
  PenTool,
  Trophy,
  UserRound,
} from 'lucide-react'
import { t } from '../i18n'

// 我们负责（TASK-EL-001）
const PLAN_NAV = [
  { to: '/', label: t('nav.home'), icon: BookOpen, end: true },
  { to: '/plans/new', label: t('nav.newPlan'), icon: Plus, end: false },
]

// 队友负责（TASK-EL-003）的学习模块入口，图标替换为 lucide-react 映射
const LEARNING_NAV = [
  { to: '/practice/listening', label: '听力精听', icon: Headphones },
  { to: '/practice/reading', label: '阅读练习', icon: BookMarked },
  { to: '/practice/writing', label: '写作练习', icon: PenTool },
  { to: '/practice/speaking', label: '口语练习', icon: BrainCircuit },
  { to: '/vocabulary/search', label: '单词查询', icon: BookOpen },
  { to: '/vocabulary/review', label: '生词复习', icon: Layers },
  { to: '/review/mistakes', label: '错题复习', icon: CircleAlert },
  { to: '/resources', label: '学习资料', icon: FolderOpen },
  { to: '/progress', label: '学习进展', icon: FileLineChart },
  { to: '/exam-results', label: '外部成绩', icon: GraduationCap },
  { to: '/leaderboard', label: '排行榜与自律', icon: Trophy },
]

export default function Layout() {
  if (!localStorage.getItem('linguahub:session')) return <Navigate to="/login" replace />
  const navigate = useNavigate()
  const session = JSON.parse(localStorage.getItem('linguahub:session') || '{}') as { role?: string; account?: string }
  const linkBase =
    'inline-flex items-center gap-1.5 rounded-md px-2 sm:px-3 py-1.5 text-sm transition'
  const linkActive = `${linkBase} bg-brand-50 text-brand-700`
  const linkInactive = `${linkBase} text-slate-600 hover:bg-slate-100 hover:text-slate-900`

  return (
    <div className="min-h-full flex flex-col">
      <header className="sticky top-0 z-10 bg-white/90 backdrop-blur border-b border-slate-200">
        <div className="max-w-5xl mx-auto w-full px-4 min-h-14 flex items-center gap-3">
          <NavLink to="/" className="shrink-0 flex items-center gap-2 font-bold text-brand-700">
            <BookOpen className="w-5 h-5" />
            <span>{t('app.title')}</span>
            <span className="hidden md:inline text-xs text-slate-400 font-normal">
              {t('app.subtitle')}
            </span>
          </NavLink>

          <nav aria-label="主导航" className="ml-auto min-w-0 flex-1 flex items-center gap-1 text-sm flex-nowrap overflow-x-auto whitespace-nowrap md:flex-wrap md:overflow-visible md:flex-auto">
            <span data-testid="session-role" className="hidden sm:inline text-xs text-slate-500">{session.role} · {session.account}</span>
            <NavLink to="/me" aria-label="我的" className={({ isActive }) => (isActive ? linkActive : linkInactive)}><UserRound className="w-4 h-4" /><span className="hidden sm:inline">我的</span></NavLink>
            <button onClick={() => { localStorage.removeItem('linguahub:session'); localStorage.removeItem('linguahub:token'); navigate('/login', { replace: true }) }} className={linkInactive}>退出</button>
            {PLAN_NAV.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  aria-label={item.label}
                  className={({ isActive }) => (isActive ? linkActive : linkInactive)}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden sm:inline">{item.label}</span>
                </NavLink>
              )
            })}
            <span className="w-px h-5 bg-slate-200 mx-1 hidden md:inline" />
            {LEARNING_NAV.map((item) => {
              const Icon = item.icon
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  aria-label={item.label}
                  className={({ isActive }) => (isActive ? linkActive : linkInactive)}
                >
                  <Icon className="w-4 h-4" />
                  <span className="hidden md:inline">{item.label}</span>
                </NavLink>
              )
            })}
          </nav>
        </div>
      </header>
      <main className="flex-1 max-w-5xl w-full mx-auto px-4 py-6">
        <Outlet />
      </main>
      <footer className="border-t border-slate-200 py-4 text-center text-xs text-slate-400">
        LinguaHub · 资料仅登记来源与链接，不复制未授权原文
      </footer>
    </div>
  )
}
