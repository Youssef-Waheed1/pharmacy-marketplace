"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState, Field, LoadingState, Notice, StatusBadge } from "@/components/PageState";
import { api, downloadBlob, errorMessage, openBlob } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/format";
import { verificationKindLabels, verificationStatusLabels } from "@/lib/labels";
import { ar } from "@/lib/strings";
import type { VerificationAdminPublic } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function AdminVerificationsPage() {
  const { loading: sessionLoading, user, isAdmin } = useSession({ requireAuth: true, adminOnly: true });
  const [statusFilter, setStatusFilter] = useState("pending");
  const [items, setItems] = useState<VerificationAdminPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const path = statusFilter ? `/admin/verifications?status=${statusFilter}` : "/admin/verifications";
      setItems(await api<VerificationAdminPublic[]>(path));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    if (!sessionLoading && user && isAdmin) void load();
  }, [sessionLoading, user, isAdmin, load]);

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await action();
      setNotice(ar.actionDone);
      await load();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function review(id: number, decision: "verify" | "reject") {
    await runAction(async () => {
      await api(`/admin/verifications/${id}/review`, {
        method: "POST",
        body: { decision, note: notes[id]?.trim() ? notes[id].trim() : null },
      });
    });
  }

  async function revoke(id: number) {
    await runAction(async () => {
      await api(`/admin/verifications/${id}/revoke`, { method: "POST" });
    });
  }

  async function restore(id: number) {
    await runAction(async () => {
      await api(`/admin/verifications/${id}/restore`, { method: "POST" });
    });
  }

  async function openProof(id: number) {
    setActionError(null);
    try {
      openBlob(await downloadBlob(`/admin/verifications/${id}/file`));
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  if (sessionLoading || (user && loading)) {
    return (
      <div className="page">
        <LoadingState />
      </div>
    );
  }
  if (!user) return <div className="page"><ErrorState message={ar.loginRequired} /></div>;
  if (!isAdmin) return <div className="page"><ErrorState message={ar.forbiddenMessage} /></div>;

  return (
    <div className="page stack">
      <h1>{ar.adminVerifications}</h1>
      {notice && <Notice>{notice}</Notice>}
      {actionError && <ErrorState message={actionError} />}
      <div className="card">
        <Field label="الحالة">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">الكل</option>
            <option value="pending">تحت المراجعة</option>
            <option value="verified">موثق</option>
            <option value="rejected">مرفوض</option>
            <option value="revoked">ملغى</option>
          </select>
        </Field>
      </div>
      {error && <ErrorState message={error} onRetry={load} />}
      {!error && items.length === 0 && <p className="muted">{ar.empty}</p>}
      {items.map((item) => (
        <article className="card stack" key={item.id}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong>
              {item.display_name} — {verificationKindLabels[item.kind]}
            </strong>
            <StatusBadge
              label={verificationStatusLabels[item.status]}
              accent={item.status === "verified"}
            />
          </div>
          <dl className="kv">
            <dt>{ar.email}</dt>
            <dd>{item.email}</dd>
            <dt>نوع الملف</dt>
            <dd>
              {item.content_type ?? "—"} — {item.size_bytes ? formatBytes(item.size_bytes) : "—"}
            </dd>
            <dt>تاريخ الرفع</dt>
            <dd>{formatDate(item.created_at)}</dd>
            {item.note && (
              <>
                <dt>{ar.verificationNote}</dt>
                <dd>{item.note}</dd>
              </>
            )}
          </dl>
          <div>
            <button type="button" className="btn btn-sm" onClick={() => openProof(item.id)}>
              فتح الإثبات
            </button>
          </div>
          {item.status === "pending" && (
            <>
              <Field label={ar.reviewNote}>
                <input
                  value={notes[item.id] ?? ""}
                  onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                  disabled={busy}
                />
              </Field>
              <div className="row">
                <button type="button" className="btn btn-primary" onClick={() => review(item.id, "verify")} disabled={busy}>
                  {ar.verifyAction}
                </button>
                <button type="button" className="btn" onClick={() => review(item.id, "reject")} disabled={busy}>
                  {ar.reject}
                </button>
              </div>
            </>
          )}
          {item.status === "verified" && (
            <div className="row">
              <button type="button" className="btn" onClick={() => revoke(item.id)} disabled={busy}>
                إلغاء التوثيق
              </button>
            </div>
          )}
          {item.status === "revoked" && (
            <div className="row">
              <button type="button" className="btn btn-primary" onClick={() => restore(item.id)} disabled={busy}>
                استعادة التوثيق
              </button>
            </div>
          )}
        </article>
      ))}
    </div>
  );
}
