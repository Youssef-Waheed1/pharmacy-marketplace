import type { ReactNode } from "react";
import { ar } from "@/lib/strings";

export function LoadingState({ text = ar.loading }: { text?: string }) {
  return (
    <div className="row" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span className="muted">{text}</span>
    </div>
  );
}

export function SkeletonCards({ count = 6 }: { count?: number }) {
  return (
    <div className="grid" aria-hidden="true">
      {Array.from({ length: count }).map((_, index) => (
        <div className="skeleton skeleton-card" key={index} />
      ))}
    </div>
  );
}

export function SkeletonBlock({ lines = 3 }: { lines?: number }) {
  return (
    <div aria-hidden="true" style={{ width: "100%" }}>
      {Array.from({ length: lines }).map((_, index) => (
        <span
          className="skeleton skeleton-line"
          key={index}
          style={{ width: index === lines - 1 ? "60%" : "100%" }}
        />
      ))}
    </div>
  );
}

export function EmptyState({
  text = ar.empty,
  title,
  icon = "✦",
  children,
}: {
  text?: string;
  title?: string;
  icon?: string;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon" aria-hidden="true">
        {icon}
      </span>
      {title && <span className="empty-title">{title}</span>}
      <p style={{ margin: 0 }}>{text}</p>
      {children}
    </div>
  );
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="alert alert-danger" role="alert">
      <span className="alert-icon" aria-hidden="true">
        {ar.errorIcon}
      </span>
      <div className="stack" style={{ gap: 8 }}>
        <span>{message}</span>
        {onRetry && (
          <button type="button" className="btn btn-sm" onClick={onRetry}>
            {ar.retry}
          </button>
        )}
      </div>
    </div>
  );
}

export function Notice({ children }: { children: ReactNode }) {
  return (
    <div className="alert alert-success" role="status">
      <span className="alert-icon" aria-hidden="true">
        ✓
      </span>
      <div>{children}</div>
    </div>
  );
}

export function StatusBadge({
  label,
  accent = false,
  cyan = false,
}: {
  label: string;
  accent?: boolean;
  cyan?: boolean;
}) {
  const cls = cyan ? " badge-cyan" : accent ? " badge-accent" : "";
  return <span className={`badge${cls}`}>{label}</span>;
}

export function Field({
  label,
  children,
  hint,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <div className="field">
      <label>{label}</label>
      {children}
      {hint && <span className="muted small">{hint}</span>}
    </div>
  );
}
