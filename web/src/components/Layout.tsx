import { NavLink, Outlet } from 'react-router-dom'
import { BookOpen, Plus } from 'lucide-react'
import { t } from '../i18n'

export default function Layout() {
  const navLinkBase =
    'inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium transition'
  const navLinkInactive = `${navLinkBase} text-gray-600 hover:bg-gray-100 hover:text-gray-900`
  const navLinkActive = `${navLinkBase} bg-brand-50 text-brand-700`

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-10 border-b border-gray-200 bg-white/90 backdrop-blur">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3">
          <div className="flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-600 text-white">
              <BookOpen size={18} />
            </div>
            <span className="text-lg font-semibold text-gray-900">{t('app.title')}</span>
          </div>
          <nav className="flex items-center gap-1">
            <NavLink
              to="/"
              end
              className={({ isActive }) => (isActive ? navLinkActive : navLinkInactive)}
            >
              <BookOpen size={16} />
              <span className="hidden sm:inline">{t('nav.home')}</span>
            </NavLink>
            <NavLink
              to="/plans/new"
              className={({ isActive }) => (isActive ? navLinkActive : navLinkInactive)}
            >
              <Plus size={16} />
              <span className="hidden sm:inline">{t('nav.newPlan')}</span>
            </NavLink>
          </nav>
        </div>
      </header>

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-6">
        <Outlet />
      </main>

      <footer className="border-t border-gray-100 bg-white py-4 text-center text-xs text-gray-400">
        LinguaHub 网页端 · 学习计划与总览
      </footer>
    </div>
  )
}
