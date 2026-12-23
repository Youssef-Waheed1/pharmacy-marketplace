"use client";

import { useCallback, useEffect, useState } from "react";
import AdminNav from "@/components/AdminNav";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  StatusBadge,
} from "@/components/PageState";
import { toast } from "@/components/Toast";
import { api, downloadBlob, errorMessage, openBlob } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/format";
import { verificationKindLabels, verificationStatusLabels } from "@/lib/labels";
import { ar } from "@/lib/strings";
import type { VerificationAdminPublic, VerificationStatus } from "@/lib/types";
import { useSession } from "@/lib/useSession";

type ActionKind = "verify" | "reject" | "revoke" | "restore";

function statusTone(status: VerificationStatus) {
  if (status === "verified") return "verified" as const;
  if (status === "pending") return "warn" as const;
  return "danger" as const;
}

const CONFIRM_TEXT: Record<ActionKind, { title: string; message: string; label: string; danger?: boolean }> = {
  verify: { title: ar.verifyConfirmTitle, message: ar.verifyConfirmMsg, label: ar.verifyAction },
  reject: { title: ar.rejectConfirmTitle, message: ar.rejectConfirmMsg, label: ar.reject, danger: true },
  revoke: { title: ar.revokeConfirmTitle, message: ar.revokeConfirmMsg, label: "إلغاء التوثيق", danger: true },
  restore: {
    title: ar.restoreVerificationConfirmTitle,
    message: ar.restoreVerificationConfirmMsg,
    label: "استعادة التوثيق",
  },
};

export default function AdminVerificationsPage() {
  const { loading: sessionLoading, user, isAdmin } = useSession({ requireAuth: true, adminOnly: true });
  const [statusFilter, setStatusFilter] = useState("pending");
  const [items, setItems] = useState<VerificationAdminPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [notes, setNotes] = useState<Record<number, string>>({});
  const [confirm, setConfirm] = useState<{ kind: ActionKind; id: number } | null>(null);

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
    try {
      await action();
      toast(ar.actionDone);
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
      setConfirm(null);
    });
  }

  async function revoke(id: number) {
    await runAction(async () => {
      await api(`/admin/verifications/${id}/revoke`, { method: "POST" });
      setConfirm(null);
    });
  }

  async function restore(id: number) {
    await runAction(async () => {
      await api(`/admin/verifications/${id}/restore`, { method: "POST" });
      setConfirm(null);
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

  const dialog = confirm ? CONFIRM_TEXT[confirm.kind] : null;

  return (
    <div className="page stack">
      <PageHeader title={ar.adminVerifications} subtitle={ar.adminVerificationsLead} />
      <AdminNav />
      {actionError && <ErrorState message={actionError} />}

      <div className="card">
        <div className="filter-bar">
          <Field label={ar.statusLabel} htmlFor="verif-status">
            <select
              id="verif-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              disabled={loading}
            >
              <option value="">{ar.allOption}</option>
              <option value="pending">تحت المراجعة</option>
              <option value="verified">موثق</option>
              <option value="rejected">مرفوض</option>
              <option value="revoked">ملغى</option>
            </select>
          </Field>
        </div>
      </div>

      {error && <ErrorState message={error} onRetry={load} />}
      {loading && <LoadingState />}
      {!loading && !error && items.length === 0 && <EmptyState />}

      {!loading && !error && items.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>المستخدم</th>
                <th>النوع</th>
                <th>{ar.statusLabel}</th>
                <th>تاريخ الرفع</th>
                <th>الملف</th>
                <th>{ar.reviewNote}</th>
                <th>{ar.actionsCol}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((item) => (
                <tr key={item.id}>
                  <td>
                    <strong>{item.display_name}</strong>
                    <div className="muted small ltr">{item.email}</div>
                  </td>
                  <td className="td-nowrap">{verificationKindLabels[item.kind]}</td>
                  <td>
                    <StatusBadge
                      label={verificationStatusLabels[item.status]}
                      tone={statusTone(item.status)}
                    />
                    {item.note && <div className="muted small">{item.note}</div>}
                  </td>
                  <td className="td-nowrap">{formatDate(item.created_at)}</td>
                  <td className="small">
                    <span className="ltr" dir="ltr">{item.content_type ?? "—"}</span>
                    <div className="muted">
                      {item.size_bytes ? formatBytes(item.size_bytes) : "—"}
                    </div>
                    <button type="button" className="btn btn-sm" onClick={() => openProof(item.id)}>
                      {ar.openProof}
                    </button>
                  </td>
                  <td style={{ minWidth: 180 }}>
                    {item.status === "pending" && (
                      <>
                        <label className="sr-only" htmlFor={`note-${item.id}`}>
                          {ar.reviewNote} #{item.id}
                        </label>
                        <input
                          id={`note-${item.id}`}
                          value={notes[item.id] ?? ""}
                          onChange={(e) => setNotes((prev) => ({ ...prev, [item.id]: e.target.value }))}
                          disabled={busy}
                        />
                      </>
                    )}
                  </td>
                  <td>
                    <div className="table-actions">
                      {item.status === "pending" && (
                        <>
                          <button
                            type="button"
                            className="btn btn-sm btn-primary"
                            onClick={() => setConfirm({ kind: "verify", id: item.id })}
                            disabled={busy}
                          >
                            {ar.verifyAction}
                          </button>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger"
                            onClick={() => setConfirm({ kind: "reject", id: item.id })}
                            disabled={busy}
                          >
                            {ar.reject}
                          </button>
                        </>
                      )}
                      {item.status === "verified" && (
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => setConfirm({ kind: "revoke", id: item.id })}
                          disabled={busy}
                        >
                          إلغاء التوثيق
                        </button>
                      )}
                      {item.status === "revoked" && (
                        <button
                          type="button"
                          className="btn btn-sm btn-primary"
                          onClick={() => setConfirm({ kind: "restore", id: item.id })}
                          disabled={busy}
                        >
                          استعادة التوثيق
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={confirm !== null}
        title={dialog?.title ?? ""}
        message={dialog?.message ?? ""}
        confirmLabel={dialog?.label ?? ""}
        danger={dialog?.danger}
        busy={busy}
        onConfirm={() => {
          if (!confirm) return;
          if (confirm.kind === "verify") void review(confirm.id, "verify");
          else if (confirm.kind === "reject") void review(confirm.id, "reject");
          else if (confirm.kind === "revoke") void revoke(confirm.id);
          else void restore(confirm.id);
        }}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
