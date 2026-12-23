"use client";

import { useCallback, useEffect, useState } from "react";
import AdminNav from "@/components/AdminNav";
import { EmptyState, ErrorState, Field, LoadingState, PageHeader } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import {
  auditActionLabels,
  auditDetailKeyLabels,
  auditEntityLabels,
  cancelReasonLabels,
  dealStateLabels,
  verificationKindLabels,
} from "@/lib/labels";
import { ar } from "@/lib/strings";
import type { AuditLogListResponse } from "@/lib/types";
import { useSession } from "@/lib/useSession";

const PAGE_SIZE = 25;

function valueLabel(key: string, value: unknown): string {
  if (value === null || value === undefined) return "—";
  if (typeof value === "boolean") return value ? "نعم" : "لا";
  if (typeof value === "number") return String(value);
  if (typeof value !== "string") return "—";
  if (key === "kind") {
    return verificationKindLabels[value as keyof typeof verificationKindLabels] ?? value;
  }
  if (key === "doc_type") {
    return value;
  }
  if (key === "from" || key === "to") {
    return dealStateLabels[value as keyof typeof dealStateLabels] ?? listingStatusLabel(value) ?? value;
  }
  if (key === "reason") {
    return cancelReasonLabels[value] ?? value;
  }
  return value;
}

function listingStatusLabel(value: string): string | undefined {
  const map: Record<string, string> = {
    verified: "موثق",
    pending: "تحت المراجعة",
    rejected: "مرفوض",
    suspended: "موقوف",
    sold: "مباع",
    withdrawn: "مسحوب",
    draft: "مسودة",
    material_edit: "تعديل جوهري",
    listing_sold: "تم بيع الإعلان",
    other_deal_agreed: "تم الاتفاق على صفقة أخرى",
    inquiry_blocked: "حظر الطلب",
    buyer_verification_revoked: "إلغاء توثيق المشتري",
    buyer_blocked: "حظر المشتري",
    listing_rejected: "رفض الإعلان",
    cancelled_by_seller: "ألغاه البائع",
    cancelled_by_buyer: "ألغاه المشتري",
  };
  return map[value];
}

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
            hint="رمز الإجراء، مثل listing.verified"
            className="grow"
          >
            <input
              id="audit-action"
              value={actionFilter}
              onChange={(e) => setActionFilter(e.target.value)}
              disabled={loading}
              dir="ltr"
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
            <table className="audit-table">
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
                    <td>
                      <div>{auditActionLabels[entry.action] ?? entry.action}</div>
                      <div className="muted small ltr" dir="ltr">
                        {entry.action}
                      </div>
                    </td>
                    <td>
                      {entry.entity_type ? (
                        <>
                          {auditEntityLabels[entry.entity_type] ?? entry.entity_type}
                          {entry.entity_id !== null && (
                            <span className="ltr" dir="ltr" style={{ marginInlineStart: 4 }}>
                              #{entry.entity_id}
                            </span>
                          )}
                        </>
                      ) : (
                        "—"
                      )}
                    </td>
                    <td>
                      {entry.actor_name ? (
                        <>
                          {entry.actor_name}
                          {entry.actor_id !== null && (
                            <span className="muted small ltr" dir="ltr" style={{ marginInlineStart: 4 }}>
                              #{entry.actor_id}
                            </span>
                          )}
                        </>
                      ) : (
                        "النظام"
                      )}
                    </td>
                    <td className="small">
                      {Object.keys(entry.details ?? {}).length === 0 ? (
                        "—"
                      ) : (
                        <ul style={{ margin: 0, paddingInlineStart: 16, listStyle: "disc" }}>
                          {Object.entries(entry.details ?? {}).map(([key, val]) => (
                            <li key={key}>
                              <span>{auditDetailKeyLabels[key] ?? key}: </span>
                              <bdi dir="ltr">{valueLabel(key, val)}</bdi>
                            </li>
                          ))}
                        </ul>
                      )}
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
