"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import ConfirmDialog from "@/components/ConfirmDialog";
import { NextStep, Stepper, type Step } from "@/components/Progress";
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
  DealState,
  ListingManage,
  SellerInquiryView,
  ViewingPublic,
} from "@/lib/types";
import { useSession } from "@/lib/useSession";
import ModeNotice from "@/components/ModeNotice";

interface InquiryRow {
  inquiry: SellerInquiryView;
  deal: DealPublic | null;
  viewings: ViewingPublic[];
}

const OPEN_DEAL_STATES: DealState[] = ["interest", "viewing", "negotiation", "agreed", "license_transfer"];
const DEAL_ORDER: DealState[] = ["interest", "viewing", "negotiation", "agreed", "license_transfer", "closed"];

type ConfirmState =
  | { kind: "approve" | "reject"; inquiryId: number }
  | { kind: "cancelDeal"; dealId: number }
  | null;

export default function SellerInquiriesPage() {
  const { loading: sessionLoading, user } = useSession({ requireAuth: true });
  const [listings, setListings] = useState<ListingManage[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [rows, setRows] = useState<InquiryRow[]>([]);
  const [loadingListings, setLoadingListings] = useState(true);
  const [loadingRows, setLoadingRows] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [scheduleInputs, setScheduleInputs] = useState<Record<number, string>>({});
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  const loadListings = useCallback(async () => {
    setLoadingListings(true);
    setError(null);
    try {
      const mine = await api<ListingManage[]>("/listings/mine");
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
    try {
      await action();
      if (selectedId !== null) await loadRows(selectedId);
      if (success) toast(success);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function decide(inquiryId: number, decision: "approve" | "reject") {
    await runAction(async () => {
      await api(`/inquiries/${inquiryId}/decision`, {
        method: "POST",
        body: { decision },
      });
      setConfirm(null);
    }, decision === "approve" ? ar.inquiryApprovedToast : ar.inquiryRejectedToast);
  }

  async function scheduleViewing(viewingId: number) {
    const input = scheduleInputs[viewingId] || defaultFutureInput(2);
    await runAction(async () => {
      await api(`/viewings/${viewingId}/schedule`, {
        method: "POST",
        body: { scheduled_time: localInputToIso(input) },
      });
    }, ar.viewingUpdatedToast);
  }

  async function viewingAction(viewingId: number, action: "complete" | "cancel") {
    await runAction(async () => {
      await api(`/viewings/${viewingId}/${action}`, { method: "POST" });
    }, ar.viewingUpdatedToast);
  }

  async function advanceDeal(deal: DealPublic) {
    const next = dealNextState[deal.state];
    if (!next) return;
    await runAction(async () => {
      await api(`/deals/${deal.id}/transition`, { method: "POST", body: { to: next } });
    }, ar.dealUpdatedToast);
  }

  async function cancelDeal(dealId: number) {
    await runAction(async () => {
      await api(`/deals/${dealId}/cancel`, { method: "POST" });
      setConfirm(null);
    }, ar.dealCancelledToast);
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
      <ModeNotice required="seller" />
      <PageHeader title={ar.sellerInquiriesTitle} subtitle={ar.sellerInquiriesSubtitle} />

      {listings.length === 0 ? (
        <EmptyState title={ar.myListingsTitle} text={ar.featuredEmpty}>
          <Link className="btn btn-primary btn-sm" href="/seller/listings">
            {ar.myListings}
          </Link>
        </EmptyState>
      ) : (
        <section className="card">
          <Field label={ar.chooseListing} htmlFor="seller-listing-select">
            <select
              id="seller-listing-select"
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

      {actionError && <ErrorState message={actionError} />}
      {error && (
        <ErrorState message={error} onRetry={() => selectedId !== null && void loadRows(selectedId)} />
      )}

      {selectedId === null && listings.length > 0 && (
        <EmptyState title={ar.sellerInquiryNoSelectTitle} text={ar.sellerInquiryNoSelectText} />
      )}
      {selectedId !== null && loadingRows && <LoadingState />}
      {selectedId !== null && !loadingRows && !error && rows.length === 0 && (
        <EmptyState text={ar.noSellerInquiries} />
      )}

      {selectedId !== null &&
        !loadingRows &&
        rows.map(({ inquiry, deal, viewings }) => {
          const dealOpen = deal !== null && OPEN_DEAL_STATES.includes(deal.state);
          const steps: Step[] = [
            { label: ar.stepRequest, state: "done" },
            { label: ar.stepAgreement, state: inquiry.agreement_status === "accepted" ? "done" : "todo" },
            {
              label: ar.stepSellerDecision,
              state:
                inquiry.status === "approved"
                  ? "done"
                  : inquiry.status === "pending"
                    ? "current"
                    : "cancelled",
            },
            {
              label: ar.stepDeal,
              state: deal ? (deal.state === "cancelled" ? "cancelled" : "done") : "todo",
            },
            { label: ar.stepReveal, state: inquiry.revealed_at ? "done" : "todo" },
          ];
          const dealCurrentIndex = deal ? DEAL_ORDER.indexOf(deal.state) : -1;

          let nextWho: string = ar.whoSeller;
          let nextTitle: string = ar.noActionNeeded;
          let nextText: string | undefined;
          if (inquiry.status === "pending") {
            nextWho = ar.whoSeller;
            nextTitle = ar.approveInquiry;
            nextText = ar.buyerHiddenNote;
          } else if (inquiry.status === "approved" && dealOpen) {
            nextWho = ar.whoSeller;
            nextTitle = dealNextState[deal!.state]
              ? `${ar.dealAdvanceBtn}: ${dealStateLabels[dealNextState[deal!.state]!]}`
              : dealStateLabels[deal!.state];
            nextText = ar.dealStateLabel + ": " + dealStateLabels[deal!.state];
          } else if (inquiry.status === "approved" && !deal) {
            nextWho = ar.whoSeller;
            nextTitle = inquiryStatusLabels.approved;
            nextText = ar.revealMissingDeal;
          } else if (deal?.state === "closed") {
            nextWho = ar.whoBoth;
            nextTitle = ar.dealClosedNote;
          } else if (deal?.state === "cancelled") {
            nextWho = ar.whoBoth;
            nextTitle = ar.dealCancelledNote;
          } else {
            nextWho = ar.whoBoth;
            nextTitle = inquiryStatusLabels[inquiry.status];
          }

          return (
            <article className="card stack-sm" key={inquiry.id}>
              <div className="row-between">
                <div className="row">
                  <h2 style={{ margin: 0, fontSize: "var(--fs-lg)" }}>
                    {ar.requestTitle} #{inquiry.id}
                  </h2>
                  <StatusBadge
                    label={inquiry.buyer_verified ? ar.buyerBadge : ar.buyerNotBadge}
                    tone={inquiry.buyer_verified ? "verified" : "warn"}
                  />
                </div>
                <StatusBadge
                  label={inquiryStatusLabels[inquiry.status]}
                  tone={
                    inquiry.status === "approved"
                      ? "verified"
                      : inquiry.status === "pending"
                        ? "warn"
                        : inquiry.status === "rejected" || inquiry.status === "blocked"
                          ? "danger"
                          : "neutral"
                  }
                />
              </div>

              <Stepper steps={steps} label={ar.dealStepperLabel} />
              <NextStep who={nextWho} title={nextTitle} text={nextText} />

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
                {inquiry.buyer_name ? (
                  <>
                    <dt>{ar.buyerName}</dt>
                    <dd>{inquiry.buyer_name}</dd>
                    <dt>{ar.buyerEmail}</dt>
                    <dd className="ltr">{inquiry.buyer_email}</dd>
                    <dt>{ar.buyerPhone}</dt>
                    <dd className="ltr">{inquiry.buyer_phone ?? "—"}</dd>
                  </>
                ) : (
                  <>
                    <dt>{ar.buyerName}</dt>
                    <dd className="muted">{ar.buyerInfoHidden}</dd>
                  </>
                )}
              </dl>

              {inquiry.status === "pending" && (
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setConfirm({ kind: "approve", inquiryId: inquiry.id })}
                    disabled={busy}
                  >
                    {ar.approveInquiry}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setConfirm({ kind: "reject", inquiryId: inquiry.id })}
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
                    <p className="muted small" style={{ margin: 0 }}>
                      {ar.noViewings}
                    </p>
                  ) : (
                    <div className="stack-sm">
                      {viewings.map((viewing) => (
                        <div className="card-nested stack-sm" key={viewing.id}>
                          <div className="row-between">
                            <span className="small">
                              {ar.requestedTime}: {formatDate(viewing.requested_time)}
                            </span>
                            <StatusBadge
                              label={viewingStatusLabels[viewing.status]}
                              tone={
                                viewing.status === "completed"
                                  ? "verified"
                                  : viewing.status === "cancelled"
                                    ? "danger"
                                    : "warn"
                              }
                            />
                          </div>
                          {viewing.scheduled_time && (
                            <span className="small">
                              {ar.scheduledTime}: {formatDate(viewing.scheduled_time)}
                            </span>
                          )}
                          {viewing.note && <span className="muted small">{viewing.note}</span>}
                          {viewing.status === "requested" && (
                            <div className="row">
                              <label className="sr-only" htmlFor={`schedule-${viewing.id}`}>
                                {ar.scheduledTime}
                              </label>
                              <input
                                id={`schedule-${viewing.id}`}
                                type="datetime-local"
                                style={{ maxWidth: 260 }}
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
                                className="btn btn-sm btn-danger"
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
                      <div className="card-head">
                        <h3 style={{ margin: 0 }}>{ar.dealTitle}</h3>
                        <StatusBadge
                          label={dealStateLabels[deal.state]}
                          tone={
                            deal.state === "closed"
                              ? "verified"
                              : deal.state === "cancelled"
                                ? "danger"
                                : "warn"
                          }
                        />
                      </div>
                      {deal.state !== "cancelled" ? (
                        <Stepper
                          label={ar.dealStepperLabel}
                          steps={DEAL_ORDER.map((state, index) => ({
                            label: dealStateLabels[state],
                            state:
                              deal.state === "closed"
                                ? "done"
                                : index < dealCurrentIndex
                                  ? "done"
                                  : index === dealCurrentIndex
                                    ? "current"
                                    : "todo",
                          }))}
                        />
                      ) : (
                        <div className="panel-note panel-note-danger">
                          {ar.dealCancelledNote}
                          {deal.cancel_reason && (
                            <> {cancelReasonLabels[deal.cancel_reason] ?? deal.cancel_reason}</>
                          )}
                        </div>
                      )}
                      {dealOpen && (
                        <div className="row">
                          {dealNextState[deal.state] && (
                            <button
                              type="button"
                              className="btn btn-primary"
                              onClick={() => advanceDeal(deal)}
                              disabled={busy}
                            >
                              {ar.dealAdvanceBtn}: {dealStateLabels[dealNextState[deal.state]!]}
                            </button>
                          )}
                          <button
                            type="button"
                            className="btn btn-danger"
                            onClick={() => setConfirm({ kind: "cancelDeal", dealId: deal.id })}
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

      <ConfirmDialog
        open={confirm?.kind === "approve" || confirm?.kind === "reject"}
        title={
          confirm?.kind === "approve" ? ar.inquiryApproveConfirmTitle : ar.inquiryRejectConfirmTitle
        }
        message={
          confirm?.kind === "approve" ? ar.inquiryApproveConfirmMsg : ar.inquiryRejectConfirmMsg
        }
        confirmLabel={confirm?.kind === "approve" ? ar.approveInquiry : ar.rejectInquiry}
        danger={confirm?.kind === "reject"}
        busy={busy}
        onConfirm={() => {
          if (confirm && (confirm.kind === "approve" || confirm.kind === "reject")) {
            void decide(confirm.inquiryId, confirm.kind);
          }
        }}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm?.kind === "cancelDeal"}
        title={ar.dealCancelConfirm}
        message={ar.cancelDealConfirmMsg}
        confirmLabel={ar.dealCancel}
        danger
        busy={busy}
        onConfirm={() => {
          if (confirm?.kind === "cancelDeal") void cancelDeal(confirm.dealId);
        }}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
