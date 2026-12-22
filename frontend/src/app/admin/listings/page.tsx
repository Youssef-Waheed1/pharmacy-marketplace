"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { ErrorState, Field, LoadingState, StatusBadge } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice } from "@/lib/format";
import { listingStatusLabels, suspendedReasonLabels } from "@/lib/labels";
import { ar } from "@/lib/strings";
import type { ListingManage } from "@/lib/types";
import { useSession } from "@/lib/useSession";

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
      <h1>{ar.adminListings}</h1>
      <div className="card">
        <Field label="الحالة">
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
            <option value="">الكل</option>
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
      {error && <ErrorState message={error} onRetry={load} />}
      {!error && items.length === 0 && <p className="muted">{ar.empty}</p>}
      <div className="stack">
        {items.map((listing) => (
          <article className="card stack" key={listing.id}>
            <div className="row" style={{ justifyContent: "space-between" }}>
              <strong>
                {listing.area} — {formatPrice(listing.price)}
              </strong>
              <StatusBadge
                label={listingStatusLabels[listing.status]}
                accent={listing.status === "verified"}
              />
            </div>
            <span className="muted small">
              {listing.private.pharmacy_name} — {listing.private.phone}
            </span>
            <span className="muted small">آخر تحديث: {formatDate(listing.updated_at)}</span>
            {listing.suspended_reason && (
              <span className="muted small">
                {ar.suspendedReasonLabel}:{" "}
                {suspendedReasonLabels[listing.suspended_reason] ?? listing.suspended_reason}
              </span>
            )}
            <div>
              <Link className="btn btn-sm btn-primary" href={`/admin/listings/${listing.id}`}>
                مراجعة الإعلان
              </Link>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
