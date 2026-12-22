"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice } from "@/lib/format";
import { listingStatusLabels, suspendedReasonLabels } from "@/lib/labels";
import { ar } from "@/lib/strings";
import type { ListingManage } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function SellerListingsPage() {
  const session = useSession({ requireAuth: true });
  const { loading: sessionLoading, user, sellerVerified } = session;
  const [items, setItems] = useState<ListingManage[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await api<ListingManage[]>("/listings/mine"));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!sessionLoading && user) void load();
  }, [sessionLoading, user, load]);

  if (sessionLoading || (user && loading)) {
    return (
      <div className="page">
        <LoadingState />
      </div>
    );
  }
  if (!user) {
    return (
      <div className="page">
        <ErrorState message={ar.loginRequired} />
      </div>
    );
  }

  return (
    <div className="page stack">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{ar.myListingsTitle}</h1>
        {sellerVerified ? (
          <Link className="btn btn-primary" href="/seller/listings/new">
            {ar.newListing}
          </Link>
        ) : (
          <Link className="btn btn-primary" href="/verification">
            {ar.goVerify}
          </Link>
        )}
      </div>
      {!sellerVerified && <div className="panel-note">{ar.sellerNotVerified}</div>}
      {error && <ErrorState message={error} onRetry={load} />}
      {!error && items.length === 0 ? (
        <EmptyState />
      ) : (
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
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span className="muted small">{formatDate(listing.updated_at)}</span>
                <Link className="btn btn-sm btn-primary" href={`/seller/listings/${listing.id}`}>
                  {ar.manageListing}
                </Link>
              </div>
              {listing.suspended_reason && (
                <div className="panel-note small">
                  {ar.suspendedReasonLabel}:{" "}
                  {suspendedReasonLabels[listing.suspended_reason] ?? listing.suspended_reason}
                </div>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
