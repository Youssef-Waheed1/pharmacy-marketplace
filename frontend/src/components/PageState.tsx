import type { ReactNode } from "react";
import {
  AlertIcon,
  CheckCircleIcon,
  InboxIcon,
} from "@/components/Icons";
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
  icon,
  children,
}: {
  text?: string;
  title?: string;
  icon?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <div className="empty">
      <span className="empty-icon" aria-hidden="true">
        {icon ?? <InboxIcon />}
      </span>
      {title && <span className="empty-title">{title}</span>}
      <p>{text}</p>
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
      <AlertIcon />
      <div className="stack-sm" style={{ gap: 8 }}>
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
      <CheckCircleIcon />
      <div>{children}</div>
    </div>
  );
}

export type BadgeTone = "neutral" | "verified" | "cyan" | "danger" | "warn" | "success";

export function StatusBadge({
  label,
  tone = "neutral",
  accent = false,
  cyan = false,
}: {
  label: string;
  tone?: BadgeTone;
  accent?: boolean;
  cyan?: boolean;
}) {
  const resolved: BadgeTone = cyan ? "cyan" : accent ? "verified" : tone;
  const cls = resolved === "neutral" ? "" : ` badge-${resolved}`;
  return <span className={`badge${cls}`}>{label}</span>;
}

export function Field({
  label,
  children,
  hint,
  error,
  htmlFor,
  optional = false,
  required = false,
  className,
}: {
  label: string;
  children: ReactNode;
  hint?: string;
  error?: string | null;
  htmlFor?: string;
  optional?: boolean;
  required?: boolean;
  className?: string;
}) {
  return (
    <div className={`field${className ? ` ${className}` : ""}`}>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
        {required && (
          <span className="req" aria-hidden="true">
            *
          </span>
        )}
        {optional && <span className="opt"> (اختياري)</span>}
      </label>
      {children}
      {hint && !error && <p className="field-hint">{hint}</p>}
      {error && (
        <p className="field-error" role="alert">
          <AlertIcon />
          <span>{error}</span>
        </p>
      )}
    </div>
  );
}

export function PageHeader({
  title,
  subtitle,
  actions,
  back,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  back?: ReactNode;
}) {
  return (
    <div className="stack-sm">
      {back}
      <div className="page-head">
        <div>
          <h1>{title}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
        {actions && <div className="page-actions">{actions}</div>}
      </div>
    </div>
  );
}
