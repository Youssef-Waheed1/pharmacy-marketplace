"use client";

import { useCallback, useEffect, useState } from "react";
import AdminNav from "@/components/AdminNav";
import { EmptyState, ErrorState, Field, LoadingState, PageHeader } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { ar } from "@/lib/strings";
import type { AuditLogListResponse } from "@/lib/types";
import { useSession } from "@/lib/useSession";

const PAGE_SIZE = 25;

export default function AdminAuditPage() {
  const { loading: sessionLoading, user, isAdmin } = useSession({ requireAuth: true, adminOnly: true });
  const [actionFilter, setActionFilter] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AuditLogListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (nextPage: number, action: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: String(nextPage), size: String(PAGE_SIZE) });
      if (action.trim()) params.set("action", action.trim());
      setData(await api<AuditLogListResponse>(`/admin/audit-logs?${params.toString()}`));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!sessionLoading && user && isAdmin) void load(1, "");
  }, [sessionLoading, user, isAdmin, load]);

  if (sessionLoading || (user && loading && !data)) {
    return (
      <div className="page">
        <LoadingState />
      </div>
    );
  }
  if (!user) return <div className="page"><ErrorState message={ar.loginRequired} /></div>;
  if (!isAdmin) return <div className="page"><ErrorState message={ar.forbiddenMessage} /></div>;

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="page stack">
      <PageHeader title={ar.adminAudit} subtitle={ar.adminAuditLead} />
      <AdminNav />

      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          setPage(1);
          void load(1, actionFilter);
        }}
      >
        <div className="filter-bar">
          <Field
            label={ar.auditAction}
            htmlFor="audit-action"
            hint="مثال: reveal.succeeded أو listing.verified"
            className="grow"
          >
            <input
              id="audit-action"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              disabled={loading}
            />
          </Field>
          <div className="form-actions" style={{ marginTop: 0 }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {ar.search}
            </button>
          </div>
        </div>
      </form>

      {error && <ErrorState message={error} onRetry={() => load(page, actionFilter)} />}
      {loading && <LoadingState />}
      {!loading && data && data.items.length === 0 && <EmptyState />}
      {!loading && data && data.items.length > 0 && (
        <>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>{ar.auditTime}</th>
                  <th>{ar.auditAction}</th>
                  <th>{ar.auditEntity}</th>
                  <th>{ar.auditActor}</th>
                  <th>التفاصيل</th>
                </tr>
              </thead>
              <tbody>
                {data.items.map((entry) => (
                  <tr key={entry.id}>
                    <td className="td-nowrap">{formatDate(entry.created_at)}</td>
                    <td className="ltr">{entry.action}</td>
                    <td>
                      {entry.entity_type ?? "—"}
                      {entry.entity_id !== null ? ` #${entry.entity_id}` : ""}
                    </td>
                    <td>{entry.actor_id ?? "النظام"}</td>
                    <td className="small ltr" style={{ direction: "ltr", textAlign: "start" }}>
                      {JSON.stringify(entry.details)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="row-between">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setPage(page - 1);
                void load(page - 1, actionFilter);
              }}
              disabled={page <= 1 || loading}
            >
              {ar.prevPage}
            </button>
            <span className="muted small">
              {ar.page} {page} / {totalPages}
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => {
                setPage(page + 1);
                void load(page + 1, actionFilter);
              }}
              disabled={page >= totalPages || loading}
            >
              {ar.nextPage}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
