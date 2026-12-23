"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState, ErrorState, LoadingState, PageHeader, StatusBadge } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { inquiryStatusLabels } from "@/lib/labels";
import { ar } from "@/lib/strings";
import type { InquiryBuyerView, InquiryStatus } from "@/lib/types";
import { useSession } from "@/lib/useSession";
import ModeNotice from "@/components/ModeNotice";

function statusTone(status: InquiryStatus) {
  if (status === "approved") return "verified" as const;
  if (status === "pending") return "warn" as const;
  if (status === "rejected" || status === "blocked") return "danger" as const;
  return "neutral" as const;
}

function nextLine(inquiry: InquiryBuyerView): string {
  if (inquiry.status === "blocked") return ar.revealSupport;
  if (inquiry.status === "pending") {
    return inquiry.agreement_status === "pending" ? ar.agreementPending : ar.revealMissingInquiryApproved;
  }
  if (inquiry.status === "approved") return ar.inquiryNext3;
  if (inquiry.status === "rejected") return ar.inquiryRejectedToast;
  return ar.withdrawnToast;
}

export default function MyInquiriesPage() {
  const session = useSession({ requireAuth: true });
  const { loading: sessionLoading, user, buyerVerified, accountType, mode, setMode } = session;
  const [sellerListings, setSellerListings] = useState(0);

  useEffect(() => {
    if (accountType !== "both") return;
    let active = true;
    api<{ length?: number }[]>("/listings/mine")
      .then((items) => {
        if (active) setSellerListings(items.length);
      })
      .catch(() => {
        if (active) setSellerListings(0);
      });
    return () => {
      active = false;
    };
  }, [accountType]);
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
      <ModeNotice required="buyer" />
      {accountType === "both" && sellerListings > 0 && (
        <div className="panel-note panel-note-warn" role="status">
          لديك إعلانات في وضع البائع تحتاج متابعة.
          <button
            type="button"
            className="btn btn-sm btn-primary"
            style={{ marginInlineStart: "var(--s3)" }}
            onClick={() => setMode("seller")}
          >
            التبديل إلى وضع البائع
          </button>
        </div>
      )}
      <PageHeader
        title={ar.myInquiriesTitle}
        subtitle={ar.inquiriesLead}
        actions={
          <Link className="btn btn-outline" href="/listings">
            {ar.homeBrowse}
          </Link>
        }
      />
      {!buyerVerified && (
        <div className="panel-note panel-note-warn">
          {ar.notVerifiedBuyer} <Link href="/verification">{ar.goVerify}</Link>
        </div>
      )}
      {error && <ErrorState message={error} onRetry={load} />}
      {!error && items.length === 0 && (
        <EmptyState title={ar.myInquiriesTitle} text={ar.empty}>
          <Link className="btn btn-primary btn-sm" href="/listings">
            {ar.homeBrowse}
          </Link>
        </EmptyState>
      )}
      {!error && items.length > 0 && (
        <div className="stack-sm">
          {items.map((inquiry) => (
            <article className="card" key={inquiry.id}>
              <div className="row-between">
                <div>
                  <h2 style={{ margin: 0, fontSize: "var(--fs-lg)" }}>{inquiry.listing_area}</h2>
                  <div className="listing-price" style={{ fontSize: "var(--fs-base)" }}>
                    <span className="ltr">{inquiry.listing_price.toLocaleString("en-US")}</span> جنيه
                  </div>
                </div>
                <StatusBadge
                  label={inquiryStatusLabels[inquiry.status]}
                  tone={statusTone(inquiry.status)}
                />
              </div>
              <p className="small" style={{ margin: "var(--s3) 0", color: "var(--muted)" }}>
                {nextLine(inquiry)}
              </p>
              <div className="row-between">
                <span className="muted small">{formatDate(inquiry.created_at)}</span>
                <Link className="btn btn-sm btn-primary" href={`/inquiries/${inquiry.id}`}>
                  {ar.viewInquiry}
                </Link>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
