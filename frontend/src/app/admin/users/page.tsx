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
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { ar } from "@/lib/strings";
import type { AdminUserListResponse, UserPublic } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function AdminUsersPage() {
  const { loading: sessionLoading, user, isAdmin } = useSession({ requireAuth: true, adminOnly: true });
  const [search, setSearch] = useState("");
  const [query, setQuery] = useState("");
  const [data, setData] = useState<AdminUserListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [target, setTarget] = useState<UserPublic | null>(null);

  const load = useCallback(async (text: string) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: "1", size: "50" });
      if (text.trim()) params.set("search", text.trim());
      setData(await api<AdminUserListResponse>(`/admin/users?${params.toString()}`));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!sessionLoading && user && isAdmin) void load(query);
  }, [sessionLoading, user, isAdmin, query, load]);

  async function toggleBlock(t: UserPublic) {
    setBusy(true);
    setActionError(null);
    try {
      await api(`/admin/users/${t.id}/${t.is_blocked ? "unblock" : "block"}`, {
        method: "POST",
      });
      toast(ar.actionDone);
      setTarget(null);
      await load(query);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (sessionLoading || (user && loading && !data)) {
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
      <PageHeader title={ar.adminUsers} subtitle={ar.adminUsersLead} />
      <AdminNav />
      {actionError && <ErrorState message={actionError} />}

      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search);
        }}
      >
        <div className="filter-bar">
          <Field label={ar.searchUser} htmlFor="user-search" className="grow">
            <input
              id="user-search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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

      {error && <ErrorState message={error} onRetry={() => load(query)} />}
      {loading && <LoadingState />}
      {!loading && data && data.items.length === 0 && <EmptyState />}
      {!loading && data && data.items.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{ar.displayName}</th>
                <th>{ar.email}</th>
                <th>{ar.role}</th>
                <th>{ar.city}</th>
                <th>{ar.statusLabel}</th>
                <th>{ar.actionsCol}</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    {item.display_name}
                    <div className="muted small">{formatDate(item.created_at)}</div>
                  </td>
                  <td className="ltr">{item.email}</td>
                  <td>{item.role === "admin" ? ar.adminRole : ar.userRole}</td>
                  <td>{item.city}</td>
                  <td>
                    {item.is_blocked ? (
                      <StatusBadge label={ar.blockedBadge} tone="danger" />
                    ) : (
                      <StatusBadge label="نشط" tone="verified" />
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className={`btn btn-sm${item.is_blocked ? "" : " btn-danger"}`}
                      onClick={() => setTarget(item)}
                      disabled={busy || item.id === user.id}
                    >
                      {item.is_blocked ? ar.unblockUser : ar.blockUser}
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <ConfirmDialog
        open={target !== null}
        title={target?.is_blocked ? ar.unblockConfirmTitle : ar.blockConfirmTitle}
        message={target?.is_blocked ? ar.unblockConfirmMsg : ar.blockConfirmMsg}
        confirmLabel={target?.is_blocked ? ar.unblockUser : ar.blockUser}
        danger={!target?.is_blocked}
        busy={busy}
        onConfirm={() => {
          if (target) void toggleBlock(target);
        }}
        onCancel={() => setTarget(null)}
      />
    </div>
  );
}
