"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import AdminNav from "@/components/AdminNav";
import {
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  StatusBadge,
} from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { listingStatusLabels, suspendedReasonLabels } from "@/lib/labels";
import { ar } from "@/lib/strings";
import type { ListingManage, ListingStatus } from "@/lib/types";
import { useSession } from "@/lib/useSession";

function statusTone(status: ListingStatus) {
  if (status === "verified") return "verified" as const;
  if (status === "pending") return "warn" as const;
  if (status === "rejected" || status === "suspended") return "danger" as const;
  return "neutral" as const;
}

export default function AdminListingsPage() {
  const { loading: sessionLoading, user, isAdmin } = useSession({ requireAuth: true, adminOnly: true });
  const [statusFilter, setStatusFilter] = useState("pending");
  const [items, setItems] = useState<ListingManage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const path = statusFilter ? `/admin/listings?status=${statusFilter}` : "/admin/listings";
      setItems(await api<ListingManage[]>(path));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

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

  return (
    <div className="page stack">
      <PageHeader title={ar.adminListings} subtitle={ar.adminListingsLead} />
      <AdminNav />

      <div className="card">
        <div className="filter-bar">
          <Field label={ar.statusLabel} htmlFor="admin-listings-status">
            <select
              id="admin-listings-status"
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              disabled={loading}
            >
              <option value="">{ar.allOption}</option>
              <option value="pending">تحت المراجعة</option>
              <option value="verified">موثق</option>
              <option value="rejected">مرفوض</option>
              <option value="suspended">موقوف</option>
              <option value="sold">مباع</option>
              <option value="withdrawn">مسحوب</option>
              <option value="draft">مسودة</option>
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
                <th>#</th>
                <th>الإعلان</th>
                <th>{ar.statusLabel}</th>
                <th>الصيدلية</th>
                <th>آخر تحديث</th>
                <th>{ar.actionsCol}</th>
              </tr>
            </thead>
            <tbody>
              {items.map((listing) => (
                <tr key={listing.id}>
                  <td>{listing.id}</td>
                  <td>
                    <strong>{listing.area}</strong>
                    <div className="small">
                      <span className="ltr">{listing.price.toLocaleString("en-US")}</span> جنيه — {listing.size_sqm} م²
                    </div>
                  </td>
                  <td>
                    <StatusBadge
                      label={listingStatusLabels[listing.status]}
                      tone={statusTone(listing.status)}
                    />
                    {listing.suspended_reason && (
                      <div className="muted small">
                        {suspendedReasonLabels[listing.suspended_reason] ?? listing.suspended_reason}
                      </div>
                    )}
                  </td>
                  <td className="small">
                    {listing.private.pharmacy_name}
                    <div className="muted ltr">{listing.private.phone}</div>
                  </td>
                  <td className="td-nowrap">{formatDate(listing.updated_at)}</td>
                  <td>
                    <Link className="btn btn-sm btn-primary" href={`/admin/listings/${listing.id}`}>
                      مراجعة الإعلان
                    </Link>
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
