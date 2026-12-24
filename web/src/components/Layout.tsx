import { useState } from 'react'
import { Navigate, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom'
import {
  ArrowLeft,
  BookOpen,
  BookMarked,
  BrainCircuit,
  CircleAlert,
  FileLineChart,
  FolderOpen,
  GraduationCap,
  Headphones,
  Layers,
  Menu,
  Moon,
  Plus,
  PenTool,
  Trophy,
  Sun,
  X,
} from 'lucide-react'
import { t } from '../i18n'
import PetalBackdrop from './PetalBackdrop'
import PracticeSidebar, { type PracticeSkill } from './PracticeSidebar'
import QuickStudyDock from './QuickStudyDock'
import AiAssistantWidget from './AiAssistantWidget'
import { useTheme } from '../theme/context'

// 我们负责（TASK-EL-001）
const PLAN_NAV = [
  { to: '/', label: t('nav.home'), icon: BookOpen, end: true },
  { to: '/plans/new', label: t('nav.newPlan'), icon: Plus, end: false },
]

// 队友负责（TASK-EL-003）的学习模块入口，图标替换为 lucide-react 映射
const LEARNING_NAV = [
  { to: '/practice/speaking/ai', label: 'AI 助手', icon: BrainCircuit },
  { to: '/journey', label: '情境闯关', icon: Layers },
  { to: '/practice/listening', label: '听力精听', icon: Headphones },
  { to: '/practice/reading', label: '阅读练习', icon: BookMarked },
  { to: '/practice/writing', label: '写作练习', icon: PenTool },
  { to: '/vocabulary/search', label: '单词查询', icon: BookOpen },
  { to: '/vocabulary/review', label: '生词复习', icon: Layers },
  { to: '/review/mistakes', label: '错题复习', icon: CircleAlert },
  { to: '/resources', label: '学习资料', icon: FolderOpen },
  { to: '/progress', label: '学习进展', icon: FileLineChart },
  { to: '/exam-results', label: '外部成绩', icon: GraduationCap },
  { to: '/leaderboard', label: '排行榜与自律', icon: Trophy },
]

export default function Layout() {
  const location = useLocation()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const { theme, toggleTheme } = useTheme()
  const onHome = location.pathname === '/'
  const onAiPage = location.pathname.startsWith('/practice/speaking/ai')
  const practiceSkill: PracticeSkill | null = (() => {
    const path = location.pathname
    if (path.startsWith('/practice/listening')) return 'listening'
    if (path.startsWith('/practice/reading')) return 'reading'
    if (path.startsWith('/practice/writing')) return 'writing'
    if (path === '/practice/speaking') return 'speaking'
    if (path === '/vocabulary/search') return 'vocabulary'
    return null
  })()
  if (!localStorage.getItem('linguahub:session')) return <Navigate to="/login" replace />

  const session = JSON.parse(localStorage.getItem('linguahub:session') || '{}') as { role?: string; account?: string; displayName?: string }
  const sessionLabel = session.displayName || session.account || ''
  const linkBase = 'inline-flex items-center gap-1.5 rounded-md px-2 sm:px-3 py-1.5 text-sm transition'
  const linkActive = `${linkBase} bg-brand-50 text-brand-700`
  const linkInactive = `${linkBase} text-slate-600 hover:bg-slate-100 hover:text-slate-900`
  const logout = () => {
    localStorage.removeItem('linguahub:session')
    localStorage.removeItem('linguahub:token')
    navigate('/login', { replace: true })
  }

  return (
    <div className="min-h-full flex flex-col relative">
      {/* 首页是不透明全屏层，花瓣在 HomePage 内部单独挂一份 */}
      {!onHome && <PetalBackdrop />}
      {onHome ? (
        <div
          className="fixed left-3 top-3 z-30"
          onMouseEnter={() => setMenuOpen(true)}
          onMouseLeave={() => setMenuOpen(false)}
        >
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            aria-label={menuOpen ? '收起菜单' : '打开菜单'}
            className="home-menu-toggle flex items-center gap-1.5 rounded-sm border border-[#d8c9a2] bg-[rgba(251,246,233,0.95)] px-2.5 py-1.5 text-sm text-[#4a3b22] shadow-sm transition hover:border-[#a8945f]"
          >
            {menuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
            <span>{menuOpen ? '收起' : '菜单'}</span>
          </button>

          {menuOpen && (
            <nav className="home-menu-panel mt-2 w-56 rounded-sm border border-[#d8c9a2] bg-[rgba(251,246,233,0.97)] p-2 shadow-lg">
              <div className="mb-2 border-b border-[#e3d7ba] px-2 pb-2 text-xs text-[#8a7a4e]">
                {session.role} · {sessionLabel}
              </div>
              <NavLink
                to="/me"
                onClick={() => setMenuOpen(false)}
                className={({ isActive }) =>
                  'flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm ' +
                  (isActive ? 'bg-[#efe6cf] text-[#4a3b22]' : 'text-[#5d5544] hover:bg-[#f3ecda]')
                }
              >
                <span className="text-sm leading-none" style={{ fontSize: 18 }}>{localStorage.getItem('linguahub:avatar') || '👤'}</span> 我的
              </NavLink>
              <button type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? '切换到浅色模式' : '切换到夜间模式'} className="flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm text-[#5d5544] hover:bg-[#f3ecda]">
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}{theme === 'dark' ? '浅色模式' : '夜间模式'}
              </button>
              {[...PLAN_NAV, ...LEARNING_NAV].map((item) => {
                const Icon = item.icon
                return (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={(item as { end?: boolean }).end}
                    onClick={() => setMenuOpen(false)}
                    className={({ isActive }) =>
                      'flex items-center gap-2 rounded-sm px-2 py-1.5 text-sm ' +
                      (isActive ? 'bg-[#efe6cf] text-[#4a3b22]' : 'text-[#5d5544] hover:bg-[#f3ecda]')
                    }
                  >
                    <Icon className="h-4 w-4 text-[#7d8a5c]" />
                    {item.label}
                  </NavLink>
                )
              })}
              <button
                type="button"
                onClick={logout}
                className="mt-1 flex w-full items-center gap-2 rounded-sm px-2 py-1.5 text-left text-sm text-[#5d5544] hover:bg-[#f3ecda]"
              >
                <X className="h-4 w-4 text-[#7d8a5c]" /> 退出登录
              </button>
            </nav>
          )}
        </div>
      ) : (
        <header className="app-header sticky top-0 z-30 bg-white/90 backdrop-blur border-b border-slate-200">
          <div className="max-w-5xl mx-auto w-full px-4 min-h-14 flex items-center gap-3">
            <button
              type="button"
              onClick={() => (window.history.length > 1 ? navigate(-1) : navigate('/'))}
              aria-label="返回上一页"
              title="返回上一页"
              className="shrink-0 inline-flex items-center justify-center w-8 h-8 rounded-full border border-slate-300 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
            >
              <ArrowLeft className="w-4 h-4" />
            </button>
            <NavLink to="/" className="shrink-0 flex items-center gap-2 font-bold text-brand-700">
              <BookOpen className="w-5 h-5" />
              <span>{t('app.title')}</span>
              <span className="hidden md:inline text-xs text-slate-400 font-normal">{t('app.subtitle')}</span>
            </NavLink>

            <nav
              aria-label="主导航"
              className="ml-auto min-w-0 flex-1 flex items-center gap-1 text-sm flex-nowrap overflow-x-auto whitespace-nowrap md:flex-wrap md:overflow-visible md:flex-auto"
            >
              <span data-testid="session-role" className="hidden sm:inline text-xs text-slate-500">
                {session.role} · {sessionLabel}
              </span>
              <NavLink to="/me" aria-label="我的" className={({ isActive }) => (isActive ? linkActive : linkInactive)}>
                <span style={{ fontSize: 16 }}>{localStorage.getItem('linguahub:avatar') || '👤'}</span>
                <span className="hidden sm:inline">我的</span>
              </NavLink>
              <button type="button" onClick={toggleTheme} aria-label={theme === 'dark' ? '切换到浅色模式' : '切换到夜间模式'} title={theme === 'dark' ? '浅色模式' : '夜间模式'} className={linkInactive}>
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}<span className="hidden sm:inline">{theme === 'dark' ? '浅色' : '夜间'}</span>
              </button>
              <button onClick={logout} className={linkInactive}>
                退出
              </button>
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
      )}

      <main
        className={
          onHome
            ? 'flex-1 w-full relative z-10'
            : 'flex-1 max-w-5xl w-full mx-auto px-4 py-6 relative z-10'
        }
      >
        <Outlet />
      </main>
      {practiceSkill && <PracticeSidebar skill={practiceSkill} />}
      <QuickStudyDock />
      {!onAiPage && <AiAssistantWidget />}
      {!onHome && (
        <footer className="relative z-10 border-t border-slate-200 py-4 text-center text-xs text-slate-400">
          LinguaHub · 资料仅登记来源与链接，不复制未授权原文
        </footer>
      )}
    </div>
  )
}
