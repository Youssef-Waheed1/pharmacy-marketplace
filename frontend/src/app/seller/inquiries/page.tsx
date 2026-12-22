"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState, ErrorState, Field, LoadingState, StatusBadge } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { defaultFutureInput, formatDate, formatPrice, localInputToIso } from "@/lib/format";
import {
  agreementLabels,
  cancelReasonLabels,
  dealNextState,
  dealStateLabels,
  inquiryStatusLabels,
  viewingStatusLabels,
} from "@/lib/labels";
import { ar } from "@/lib/strings";
import type {
  DealPublic,
  ListingManage,
  SellerInquiryView,
  ViewingPublic,
} from "@/lib/types";
import { useSession } from "@/lib/useSession";

interface InquiryRow {
  inquiry: SellerInquiryView;
  deal: DealPublic | null;
  viewings: ViewingPublic[];
}

const OPEN_DEAL_STATES = ["interest", "viewing", "negotiation", "agreed", "license_transfer"];

export default function SellerInquiriesPage() {
  const { loading: sessionLoading, user } = useSession({ requireAuth: true });
  const [listings, setListings] = useState<ListingManage[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [rows, setRows] = useState<InquiryRow[]>([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scheduleInputs, setScheduleInputs] = useState<Record<number, string>>({});

  const loadListings = useCallback(async () => {
    setLoadingListings(true);
    setError(null);
    try {
      const [mine, all] = await Promise.all([
        api<ListingManage[]>("/listings/mine"),
        Promise.resolve(null),
      ]);
      void all;
      setListings(mine);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoadingListings(false);
    }
  }, []);

  useEffect(() => {
    if (!sessionLoading && user) void loadListings();
  }, [sessionLoading, user, loadListings]);

  const loadRows = useCallback(async (listingId: number) => {
    setLoadingRows(true);
    setError(null);
    setActionError(null);
    try {
      const inquiries = await api<SellerInquiryView[]>(`/listings/${listingId}/inquiries`);
      const enriched = await Promise.all(
        inquiries.map(async (inquiry) => {
          const [deal, viewings] = await Promise.all([
            inquiry.deal_id
              ? api<DealPublic>(`/deals/${inquiry.deal_id}`).catch(() => null)
              : Promise.resolve(null),
            api<ViewingPublic[]>(`/inquiries/${inquiry.id}/viewings`).catch(() => []),
          ]);
          return { inquiry, deal, viewings };
        }),
      );
      setRows(enriched);
    } catch (err) {
      setError(errorMessage(err));
      setRows([]);
    } finally {
      setLoadingRows(false);
    }
  }, []);

  useEffect(() => {
    if (selectedId !== null) void loadRows(selectedId);
  }, [selectedId, loadRows]);

  async function runAction(action: () => Promise<void>, success?: string) {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await action();
      if (selectedId !== null) await loadRows(selectedId);
      if (success) setNotice(success);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function decide(inquiryId: number, decision: "approve" | "reject") {
    await runAction(
      async () => {
        await api(`/inquiries/${inquiryId}/decision`, {
          method: "POST",
          body: { decision },
        });
      },
      decision === "approve" ? ar.inquiryApprovedToast : ar.inquiryRejectedToast,
    );
  }

  async function scheduleViewing(viewingId: number) {
    const input = scheduleInputs[viewingId] || defaultFutureInput(2);
    await runAction(
      async () => {
        await api(`/viewings/${viewingId}/schedule`, {
          method: "POST",
          body: { scheduled_time: localInputToIso(input) },
        });
      },
      ar.viewingUpdatedToast,
    );
  }

  async function viewingAction(viewingId: number, action: "complete" | "cancel") {
    await runAction(
      async () => {
        await api(`/viewings/${viewingId}/${action}`, { method: "POST" });
      },
      ar.viewingUpdatedToast,
    );
  }

  async function advanceDeal(deal: DealPublic) {
    const next = dealNextState[deal.state];
    if (!next) return;
    await runAction(
      async () => {
        await api(`/deals/${deal.id}/transition`, { method: "POST", body: { to: next } });
      },
      ar.dealUpdatedToast,
    );
  }

  async function cancelDeal(dealId: number) {
    await runAction(
      async () => {
        await api(`/deals/${dealId}/cancel`, { method: "POST" });
      },
      ar.dealCancelledToast,
    );
  }

  if (sessionLoading || (user && loadingListings)) {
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
      <h1>{ar.sellerInquiriesTitle}</h1>
      <p className="muted">{ar.sellerInquiriesSubtitle}</p>
      {listings.length === 0 ? (
        <div className="stack">
          <EmptyState />
          <Link className="btn btn-primary" href="/seller/listings">
            {ar.myListings}
          </Link>
        </div>
      ) : (
        <section className="card">
          <Field label={ar.chooseListing}>
            <select
              value={selectedId ?? ""}
              onChange={(e) => setSelectedId(e.target.value ? Number(e.target.value) : null)}
            >
              <option value="">—</option>
              {listings.map((listing) => (
                <option key={listing.id} value={listing.id}>
                  {listing.area} — {formatPrice(listing.price)}
                </option>
              ))}
            </select>
          </Field>
        </section>
      )}

      {notice && (
        <div className="alert alert-success" role="status">
          <span className="alert-icon" aria-hidden="true">✓</span>
          <div>{notice}</div>
        </div>
      )}
      {actionError && <ErrorState message={actionError} />}
      {error && <ErrorState message={error} onRetry={() => selectedId !== null && loadRows(selectedId)} />}

      {selectedId !== null && loadingRows && <LoadingState />}
      {selectedId !== null && !loadingRows && !error && rows.length === 0 && (
        <EmptyState text={ar.noSellerInquiries} />
      )}

      {selectedId !== null &&
        !loadingRows &&
        rows.map(({ inquiry, deal, viewings }) => {
          const dealOpen = deal !== null && OPEN_DEAL_STATES.includes(deal.state);
          return (
            <article className="card stack" key={inquiry.id}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <div className="row">
                  <strong>طلب #{inquiry.id}</strong>
                  <StatusBadge
                    label={inquiry.buyer_verified ? ar.buyerBadge : ar.buyerNotBadge}
                    accent={inquiry.buyer_verified}
                  />
                </div>
                <StatusBadge
                  label={inquiryStatusLabels[inquiry.status]}
                  accent={inquiry.status === "approved"}
                />
              </div>

              <dl className="kv">
                <dt>{ar.buyerCity}</dt>
                <dd>{inquiry.buyer_city}</dd>
                <dt>{ar.buyerExperience}</dt>
                <dd>{inquiry.buyer_experience_years} سنة</dd>
                <dt>{ar.agreementsTitle}</dt>
                <dd>{agreementLabels[inquiry.agreement_status]}</dd>
                <dt>{ar.inquiryCreatedAt}</dt>
                <dd>{formatDate(inquiry.created_at)}</dd>
                <dt>{ar.buyerMessage}</dt>
                <dd style={{ whiteSpace: "pre-wrap" }}>{inquiry.message}</dd>
                {inquiry.revealed_at && (
                  <>
                    <dt>{ar.inquiryRevealedAt}</dt>
                    <dd>{formatDate(inquiry.revealed_at)}</dd>
                  </>
                )}
                {inquiry.buyer_name && (
                  <>
                    <dt>{ar.buyerName}</dt>
                    <dd>{inquiry.buyer_name}</dd>
                    <dt>{ar.buyerEmail}</dt>
                    <dd>{inquiry.buyer_email}</dd>
                    <dt>{ar.buyerPhone}</dt>
                    <dd>{inquiry.buyer_phone ?? "—"}</dd>
                  </>
                )}
              </dl>
              {!inquiry.buyer_name && inquiry.status === "pending" && (
                <p className="muted small">{ar.buyerHiddenNote}</p>
              )}

              {inquiry.status === "pending" && (
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => decide(inquiry.id, "approve")}
                    disabled={busy}
                  >
                    {ar.approveInquiry}
                  </button>
                  <button
                    type="button"
                    className="btn"
                    onClick={() => decide(inquiry.id, "reject")}
                    disabled={busy}
                  >
                    {ar.rejectInquiry}
                  </button>
                </div>
              )}

              {inquiry.status === "approved" && (
                <>
                  <hr className="divider" />
                  <h3>{ar.viewingsTitle}</h3>
                  {viewings.length === 0 ? (
                    <p className="muted small">{ar.noViewings}</p>
                  ) : (
                    <div className="stack">
                      {viewings.map((viewing) => (
                        <div className="card stack" key={viewing.id} style={{ background: "var(--surface-2)" }}>
                          <div className="row" style={{ justifyContent: "space-between" }}>
                            <span>
                              {ar.requestedTime}: {formatDate(viewing.requested_time)}
                            </span>
                            <StatusBadge label={viewingStatusLabels[viewing.status]} />
                          </div>
                          {viewing.scheduled_time && (
                            <span>
                              {ar.scheduledTime}: {formatDate(viewing.scheduled_time)}
                            </span>
                          )}
                          {viewing.note && <span className="muted small">{viewing.note}</span>}
                          {viewing.status === "requested" && (
                            <div className="row">
                              <input
                                type="datetime-local"
                                aria-label={ar.scheduledTime}
                                value={scheduleInputs[viewing.id] ?? defaultFutureInput(2)}
                                onChange={(e) =>
                                  setScheduleInputs((prev) => ({
                                    ...prev,
                                    [viewing.id]: e.target.value,
                                  }))
                                }
                                disabled={busy}
                              />
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                onClick={() => scheduleViewing(viewing.id)}
                                disabled={busy}
                              >
                                {ar.scheduleViewing}
                              </button>
                            </div>
                          )}
                          {viewing.status === "scheduled" && (
                            <div className="row">
                              <button
                                type="button"
                                className="btn btn-sm btn-primary"
                                onClick={() => viewingAction(viewing.id, "complete")}
                                disabled={busy}
                              >
                                {ar.completeViewing}
                              </button>
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() => viewingAction(viewing.id, "cancel")}
                                disabled={busy}
                              >
                                {ar.cancelViewing}
                              </button>
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  )}

                  {deal && (
                    <>
                      <hr className="divider" />
                      <h3>{ar.dealTitle}</h3>
                      <dl className="kv">
                        <dt>{ar.dealStateLabel}</dt>
                        <dd>{dealStateLabels[deal.state]}</dd>
                        {deal.cancel_reason && (
                          <>
                            <dt>سبب الإلغاء</dt>
                            <dd>{cancelReasonLabels[deal.cancel_reason] ?? deal.cancel_reason}</dd>
                          </>
                        )}
                        {dealNextState[deal.state] && (
                          <>
                            <dt>الخطوة التالية</dt>
                            <dd>{dealStateLabels[dealNextState[deal.state]!]}</dd>
                          </>
                        )}
                      </dl>
                      {dealOpen && (
                        <div className="row">
                          {dealNextState[deal.state] && (
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => advanceDeal(deal)}
                              disabled={busy}
                            >
                              {ar.dealAdvance}: {dealStateLabels[dealNextState[deal.state]!]}
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn"
                            onClick={() => cancelDeal(deal.id)}
                            disabled={busy}
                          >
                            {ar.dealCancel}
                          </button>
                        </div>
                      )}
                    </>
                  )}
                </>
              )}
            </article>
          );
        })}
    </div>
  );
}
