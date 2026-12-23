"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { listingStatusLabels, suspendedReasonLabels } from "@/lib/labels";
import { ar } from "@/lib/strings";
import type { ListingManage, ListingStatus } from "@/lib/types";
import { useSession } from "@/lib/useSession";
import ModeNotice from "@/components/ModeNotice";

function statusTone(status: ListingStatus) {
  if (status === "verified") return "verified" as const;
  if (status === "pending") return "warn" as const;
  if (status === "rejected" || status === "suspended") return "danger" as const;
  return "neutral" as const;
}

function nextHint(status: ListingStatus): string {
  switch (status) {
    case "draft":
      return ar.listingNextDraft;
    case "rejected":
      return ar.listingNextRejected;
    case "pending":
      return ar.listingNextPending;
    case "verified":
      return ar.listingNextVerified;
    case "suspended":
      return ar.listingNextSuspended;
    case "sold":
      return ar.listingNextSold;
    default:
      return ar.listingNextWithdrawn;
  }
}

export default function SellerListingsPage() {
  const session = useSession({ requireAuth: true });
  const { loading: sessionLoading, user, sellerVerified, accountType, mode, setMode } = session;
  const [buyerInquiries, setBuyerInquiries] = useState(0);

  useEffect(() => {
    if (accountType !== "both") return;
    let active = true;
    api<unknown[]>("/inquiries/mine")
      .then((items) => {
        if (active) setBuyerInquiries(items.filter((x: any) => x.status === "pending" || x.status === "approved").length);
      })
      .catch(() => {
        if (active) setBuyerInquiries(0);
      });
    return () => {
      active = false;
    };
  }, [accountType]);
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
      <ModeNotice required="seller" />
      {accountType === "both" && buyerInquiries > 0 && (
        <div className="panel-note panel-note-warn" role="status">
          لديك طلبات اهتمام كمشتري تحتاج متابعة.
          <button
            type="button"
            className="btn btn-sm btn-primary"
            style={{ marginInlineStart: "var(--s3)" }}
            onClick={() => setMode("buyer")}
          >
            التبديل إلى وضع المشتري
          </button>
        </div>
      )}
      <PageHeader
        title={ar.myListingsTitle}
        subtitle={ar.sellerListingsLead}
        actions={
          sellerVerified ? (
            <Link className="btn btn-primary" href="/seller/listings/new">
              {ar.newListing}
            </Link>
          ) : (
            <Link className="btn btn-primary" href="/verification">
              {ar.goVerify}
            </Link>
          )
        }
      />
      {!sellerVerified && (
        <div className="panel-note panel-note-warn">{ar.sellerNotVerified}</div>
      )}
      {error && <ErrorState message={error} onRetry={load} />}
      {!error && items.length === 0 && (
        <EmptyState title={ar.myListingsTitle} text={ar.noListingsTitle}>
          {sellerVerified ? (
            <Link className="btn btn-primary btn-sm" href="/seller/listings/new">
              {ar.newListing}
            </Link>
          ) : (
            <Link className="btn btn-primary btn-sm" href="/verification">
              {ar.goVerify}
            </Link>
          )}
        </EmptyState>
      )}
      {!error && items.length > 0 && (
        <div className="stack-sm">
          {items.map((listing) => (
            <article className="card" key={listing.id}>
              <div className="row-between">
                <div>
                  <h2 style={{ margin: 0, fontSize: "var(--fs-lg)" }}>{listing.area}</h2>
                  <div className="listing-price" style={{ fontSize: "var(--fs-base)" }}>
                    <span className="ltr">{listing.price.toLocaleString("en-US")}</span> جنيه
                    <span className="muted small" style={{ fontWeight: 400 }}>
                      {" "}
                      — {listing.size_sqm} م²
                    </span>
                  </div>
                </div>
                <StatusBadge
                  label={listingStatusLabels[listing.status]}
                  tone={statusTone(listing.status)}
                />
              </div>
              <p className="small" style={{ margin: "var(--s3) 0", color: "var(--muted)" }}>
                {nextHint(listing.status)}
              </p>
              {listing.suspended_reason && (
                <div className="panel-note panel-note-danger" style={{ marginBottom: "var(--s3)" }}>
                  {ar.suspendedReasonLabel}:{" "}
                  {suspendedReasonLabels[listing.suspended_reason] ?? listing.suspended_reason}
                </div>
              )}
              <div className="row-between">
                <span className="muted small">{formatDate(listing.updated_at)}</span>
                <Link className="btn btn-sm btn-primary" href={`/seller/listings/${listing.id}`}>
                  {ar.manageListing}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
