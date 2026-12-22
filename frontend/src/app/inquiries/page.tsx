"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState, ErrorState, LoadingState, StatusBadge } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice } from "@/lib/format";
import { inquiryStatusLabels } from "@/lib/labels";
import { ar } from "@/lib/strings";
import type { InquiryBuyerView } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function MyInquiriesPage() {
  const session = useSession({ requireAuth: true });
  const { loading: sessionLoading, user, buyerVerified } = session;
  const [items, setItems] = useState<InquiryBuyerView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setItems(await api<InquiryBuyerView[]>("/inquiries/mine"));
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
      <h1>{ar.myInquiriesTitle}</h1>
      {!buyerVerified && (
        <div className="panel-note">
          {ar.notVerifiedBuyer}{" "}
          <Link href="/verification">{ar.goVerify}</Link>
        </div>
      )}
      {error && <ErrorState message={error} onRetry={load} />}
      {!error && items.length === 0 ? (
        <EmptyState />
      ) : (
        <div className="stack">
          {items.map((inquiry) => (
            <article className="card stack" key={inquiry.id}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <strong>
                  {inquiry.listing_area} — {formatPrice(inquiry.listing_price)}
                </strong>
                <StatusBadge
                  label={inquiryStatusLabels[inquiry.status]}
                  accent={inquiry.status === "approved"}
                />
              </div>
              <p className="small" style={{ margin: 0 }}>
                {inquiry.message}
              </p>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span className="muted small">{formatDate(inquiry.created_at)}</span>
                <Link className="btn btn-sm btn-primary" href={`/inquiries/${inquiry.id}`}>
                  {ar.inquiryDetailsTitle}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
