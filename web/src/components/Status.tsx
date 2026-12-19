import type { ReactNode } from "react";

export function Loading({ text = "正在加载…" }: { text?: string }) {
  return (
    <div className="text-center py-5 lh-muted">
      <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true" />
      {text}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="alert alert-danger d-flex flex-wrap align-items-center gap-2" role="alert">
      <i className="fa-solid fa-triangle-exclamation" aria-hidden="true" />
      <span className="flex-grow-1">{message}</span>
      {onRetry && (
        <button type="button" className="btn btn-sm btn-outline-danger" onClick={onRetry}>
          重试
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="text-center py-5 lh-card">
      <i className="fa-regular fa-folder-open fs-3 lh-muted" aria-hidden="true" />
      <p className="mt-3 mb-1 fw-semibold">{title}</p>
      {hint && <p className="lh-muted small mb-0">{hint}</p>}
    </div>
  );
}

export function Tag({ children, tone = "light" }: { children: ReactNode; tone?: string }) {
  return <span className={`badge text-bg-${tone} me-1 mb-1`}>{children}</span>;
}

export function PageHeader({
  title,
  subtitle,
  icon,
  actions,
}: {
  title: string;
  subtitle?: string;
  icon: string;
  actions?: ReactNode;
}) {
  return (
    <div className="d-flex flex-wrap align-items-start gap-3 mb-3">
      <span className="lh-icon-box">
        <i className={`fa-solid ${icon}`} aria-hidden="true" />
      </span>
      <div className="flex-grow-1">
        <h1 className="h4 mb-1">{title}</h1>
        {subtitle && <p className="lh-muted small mb-0">{subtitle}</p>}
      </div>
      {actions && <div className="d-flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}
