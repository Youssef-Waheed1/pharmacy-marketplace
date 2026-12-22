"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState, Field, LoadingState, Notice, StatusBadge } from "@/components/PageState";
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
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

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

  async function toggleBlock(target: UserPublic) {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await api(`/admin/users/${target.id}/${target.is_blocked ? "unblock" : "block"}`, {
        method: "POST",
      });
      setNotice(ar.actionDone);
      await load(query);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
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
      <h1>{ar.adminUsers}</h1>
      {notice && <Notice>{notice}</Notice>}
      {actionError && <ErrorState message={actionError} />}
      <form
        className="card"
        onSubmit={(e) => {
          e.preventDefault();
          setQuery(search);
        }}
      >
        <Field label={ar.searchUser}>
          <input value={search} onChange={(e) => setSearch(e.target.value)} disabled={loading} />
        </Field>
        <button type="submit" className="btn btn-primary" disabled={loading}>
          {ar.search}
        </button>
      </form>
      {error && <ErrorState message={error} onRetry={() => load(query)} />}
      {data && data.items.length === 0 && <p className="muted">{ar.empty}</p>}
      {data && data.items.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>{ar.displayName}</th>
                <th>{ar.email}</th>
                <th>{ar.role}</th>
                <th>{ar.city}</th>
                <th>الحالة</th>
                <th>إجراء</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((item) => (
                <tr key={item.id}>
                  <td>
                    {item.display_name}
                    <div className="muted small">{formatDate(item.created_at)}</div>
                  </td>
                  <td>{item.email}</td>
                  <td>{item.role === "admin" ? ar.adminRole : ar.userRole}</td>
                  <td>{item.city}</td>
                  <td>
                    {item.is_blocked ? (
                      <StatusBadge label={ar.blockedBadge} />
                    ) : (
                      <StatusBadge label="نشط" accent />
                    )}
                  </td>
                  <td>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => toggleBlock(item)}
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
    </div>
  );
}
