"use client";

import { useCallback, useEffect, useState } from "react";
import { ErrorState, Field, LoadingState, StatusBadge } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { cancelReasonLabels, dealStateLabels } from "@/lib/labels";
import { ar } from "@/lib/strings";
import type { AdminDealListResponse, DealState } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function AdminDealsPage() {
  const { loading: sessionLoading, user, isAdmin } = useSession({ requireAuth: true, adminOnly: true });
  const [stateFilter, setStateFilter] = useState("");
  const [data, setData] = useState<AdminDealListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({ page: "1", size: "100" });
      if (stateFilter) params.set("state", stateFilter);
      setData(await api<AdminDealListResponse>(`/admin/deals?${params.toString()}`));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [stateFilter]);

  useEffect(() => {
    if (!sessionLoading && user && isAdmin) void load();
  }, [sessionLoading, user, isAdmin, load]);

  if (sessionLoading || (user && loading)) {
    return (
      <div className="page">
        <LoadingState />
      </div>
    );
  }
  if (!user) return <div className="page"><ErrorState message={ar.loginRequired} /></div>;
  if (!isAdmin) return <div className="page"><ErrorState message={ar.forbiddenMessage} /></div>;

  const states: DealState[] = [
    "interest",
    "viewing",
    "negotiation",
    "agreed",
    "license_transfer",
    "closed",
    "cancelled",
  ];

  return (
    <div className="page stack">
      <h1>{ar.adminDeals}</h1>
      <div className="card">
        <Field label={ar.dealStateLabel}>
          <select value={stateFilter} onChange={(e) => setStateFilter(e.target.value)}>
            <option value="">الكل</option>
            {states.map((state) => (
              <option key={state} value={state}>
                {dealStateLabels[state]}
              </option>
            ))}
          </select>
        </Field>
      </div>
      {error && <ErrorState message={error} onRetry={load} />}
      {data && data.items.length === 0 && <p className="muted">{ar.empty}</p>}
      {data && data.items.length > 0 && (
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>الإعلان</th>
                <th>البائع</th>
                <th>المشتري</th>
                <th>{ar.dealStateLabel}</th>
                <th>سبب الإلغاء</th>
                <th>آخر تحديث</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((deal) => (
                <tr key={deal.id}>
                  <td>{deal.id}</td>
                  <td>#{deal.listing_id} — {deal.listing_area}</td>
                  <td>{deal.seller_email}</td>
                  <td>{deal.buyer_email}</td>
                  <td>
                    <StatusBadge
                      label={dealStateLabels[deal.state]}
                      accent={deal.state === "closed"}
                    />
                  </td>
                  <td>
                    {deal.cancel_reason
                      ? cancelReasonLabels[deal.cancel_reason] ?? deal.cancel_reason
                      : "—"}
                  </td>
                  <td>{formatDate(deal.updated_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
