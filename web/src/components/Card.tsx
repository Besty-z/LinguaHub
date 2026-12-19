import type { ReactNode } from 'react'

interface CardProps {
  title?: string
  action?: ReactNode
  children: ReactNode
}

export default function Card({ title, action, children }: CardProps) {
  return (
    <section className="rounded-xl border border-gray-100 bg-white p-5 shadow-sm">
      {(title || action) && (
        <header className="mb-3 flex items-center justify-between gap-3">
          {title && <h3 className="text-base font-semibold text-gray-900">{title}</h3>}
          {action}
        </header>
      )}
      {children}
    </section>
  )
}
