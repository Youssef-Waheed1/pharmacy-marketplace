import type { ReactNode } from "react";
import { ar } from "@/lib/strings";

export function LoadingState({ text = ar.loading }: { text?: string }) {
  return (
    <div className="row" role="status" aria-live="polite">
      <span className="spinner" aria-hidden="true" />
      <span>{text}</span>
    </div>
  );
}

export function EmptyState({ text = ar.empty }: { text?: string }) {
  return <p className="muted">{text}</p>;
}

export function ErrorState({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="alert" role="alert">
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
}: {
  label: string;
  accent?: boolean;
}) {
  return <span className={`badge${accent ? " badge-accent" : ""}`}>{label}</span>;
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
