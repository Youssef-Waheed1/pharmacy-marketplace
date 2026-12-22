"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ErrorState, Field, LoadingState, Notice, StatusBadge } from "@/components/PageState";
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
  ContactOut,
  DealPublic,
  InquiryBuyerView,
  ViewingPublic,
} from "@/lib/types";
import { useSession } from "@/lib/useSession";

const ACTIVE_DEAL_STATES = ["interest", "viewing", "negotiation", "agreed", "license_transfer"];

export default function InquiryDetailPage() {
  const params = useParams<{ id: string }>();
  const inquiryId = Number(params.id);
  const session = useSession({ requireAuth: true });
  const { loading: sessionLoading, user, buyerVerified } = session;

  const [inquiry, setInquiry] = useState<InquiryBuyerView | null>(null);
  const [deal, setDeal] = useState<DealPublic | null>(null);
  const [viewings, setViewings] = useState<ViewingPublic[]>([]);
  const [contact, setContact] = useState<ContactOut | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [viewingTime, setViewingTime] = useState(defaultFutureInput(3));
  const [viewingNote, setViewingNote] = useState("");
  const [scheduleInputs, setScheduleInputs] = useState<Record<number, string>>({});

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [mine, viewingList] = await Promise.all([
        api<InquiryBuyerView[]>("/inquiries/mine"),
        api<ViewingPublic[]>(`/inquiries/${inquiryId}/viewings`),
      ]);
      const found = mine.find((item) => item.id === inquiryId) ?? null;
      setInquiry(found);
      setViewings(viewingList);
      if (found?.deal_id) {
        try {
          setDeal(await api<DealPublic>(`/deals/${found.deal_id}`));
        } catch {
          setDeal(null);
        }
      } else {
        setDeal(null);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [inquiryId]);

  useEffect(() => {
    if (!sessionLoading && user && Number.isFinite(inquiryId)) void load();
  }, [sessionLoading, user, inquiryId, load]);

  function missingRevealReason(): string | null {
    if (!inquiry) return ar.revealSupport;
    if (inquiry.status === "blocked") return ar.revealSupport;
    if (!buyerVerified) return ar.revealMissingBuyerVerified;
    if (inquiry.status === "pending") return ar.revealMissingInquiryApproved;
    if (inquiry.agreement_status !== "accepted") return ar.revealMissingAgreement;
    if (inquiry.status !== "approved") return ar.revealMissingDeal;
    if (!deal) return ar.revealMissingDeal;
    if (deal.state === "cancelled") return ar.revealMissingDealCancelled;
    if (deal.state === "closed") return ar.revealMissingListing;
    return null;
  }

  const revealMissing = missingRevealReason();

  async function runAction(action: () => Promise<void>, success?: string) {
    setBusy(true);
    setActionError(null);
    setNotice(null);
    try {
      await action();
      if (success) setNotice(success);
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function acceptAgreement() {
    await runAction(async () => {
      await api(`/inquiries/${inquiryId}/agreement/accept`, { method: "POST" });
      await load();
    }, ar.agreementAcceptedToast);
  }

  async function revealContact() {
    await runAction(async () => {
      try {
        const data = await api<ContactOut>(`/inquiries/${inquiryId}/contact`, {
          method: "POST",
        });
        setContact(data);
        await load();
      } catch (err) {
        setContact(null);
        throw err;
      }
    }, ar.revealDone);
  }

  async function withdrawInquiry() {
    await runAction(async () => {
      await api(`/inquiries/${inquiryId}/withdraw`, { method: "POST" });
      await load();
    }, ar.withdrawnToast);
  }

  async function requestViewing(event: React.FormEvent) {
    event.preventDefault();
    await runAction(async () => {
      await api(`/inquiries/${inquiryId}/viewings`, {
        method: "POST",
        body: {
          requested_time: localInputToIso(viewingTime),
          ...(viewingNote.trim() ? { note: viewingNote.trim() } : {}),
        },
      });
      setViewingNote("");
      await load();
    }, ar.viewingRequestedToast);
  }

  async function cancelViewing(viewingId: number) {
    await runAction(async () => {
      await api(`/viewings/${viewingId}/cancel`, { method: "POST" });
      await load();
    }, ar.viewingUpdatedToast);
  }

  async function cancelDeal() {
    if (!inquiry?.deal_id) return;
    await runAction(async () => {
      await api(`/deals/${inquiry.deal_id}/cancel`, { method: "POST" });
      await load();
    }, ar.dealCancelledToast);
  }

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
  if (error) {
    return (
      <div className="page stack">
        <ErrorState message={error} onRetry={load} />
        <Link href="/inquiries">{ar.myInquiries}</Link>
      </div>
    );
  }
  if (!inquiry) {
    return (
      <div className="page stack">
        <ErrorState message={ar.notFoundText} />
        <Link href="/inquiries">{ar.myInquiries}</Link>
      </div>
    );
  }

  const dealActive = deal !== null && ACTIVE_DEAL_STATES.includes(deal.state);

  return (
    <div className="page stack">
      <Link href="/inquiries" className="small">
        {ar.back}
      </Link>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{ar.inquiryDetailsTitle}</h1>
        <StatusBadge
          label={inquiryStatusLabels[inquiry.status]}
          accent={inquiry.status === "approved"}
        />
      </div>

      {notice && <Notice>{notice}</Notice>}
      {actionError && <ErrorState message={actionError} />}

      <section className="card stack">
        <dl className="kv">
          <dt>{ar.inquiryListingArea}</dt>
          <dd>{inquiry.listing_area}</dd>
          <dt>{ar.inquiryListingPrice}</dt>
          <dd>{formatPrice(inquiry.listing_price)}</dd>
          <dt>{ar.inquiryStatusLabel}</dt>
          <dd>{inquiryStatusLabels[inquiry.status]}</dd>
          <dt>{ar.inquiryCreatedAt}</dt>
          <dd>{formatDate(inquiry.created_at)}</dd>
          <dt>{ar.inquiryRevealedAt}</dt>
          <dd>{formatDate(inquiry.revealed_at)}</dd>
          <dt>{ar.buyerMessage}</dt>
          <dd style={{ whiteSpace: "pre-wrap" }}>{inquiry.message}</dd>
        </dl>
        {inquiry.status === "pending" && (
          <button
            type="button"
            className="btn"
            onClick={withdrawInquiry}
            disabled={busy}
          >
            {ar.withdrawInquiry}
          </button>
        )}
      </section>

      <section className="card stack">
        <h2>{ar.agreementsTitle}</h2>
        <div className="row">
          <StatusBadge
            label={agreementLabels[inquiry.agreement_status]}
            accent={inquiry.agreement_status === "accepted"}
          />
        </div>
        {inquiry.agreement_status === "pending" && inquiry.status === "pending" ? (
          <>
            <p className="muted small">{ar.agreementText}</p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={acceptAgreement}
              disabled={busy}
            >
              {ar.acceptAgreement}
            </button>
          </>
        ) : (
          <p className="muted small">
            {inquiry.agreement_status === "accepted"
              ? ar.agreementAccepted
              : "الاتفاقية غير متاحة الآن."}
          </p>
        )}
      </section>

      <section className="card stack">
        <h2>{ar.revealTitle}</h2>
        <p className="muted small">{ar.homeHow4}</p>
        <button
          type="button"
          className="btn btn-primary"
          onClick={revealContact}
          disabled={busy || revealMissing !== null}
        >
          {busy ? ar.revealFetching : ar.revealButton}
        </button>
        {revealMissing && <p className="muted small">{revealMissing}</p>}
        {revealMissing === null && !contact && (
          <p className="muted small">{ar.revealReady}</p>
        )}
        {contact && (
          <dl className="kv">
            <dt>{ar.pharmacyName}</dt>
            <dd>{contact.pharmacy_name}</dd>
            <dt>{ar.exactAddress}</dt>
            <dd>{contact.exact_address}</dd>
            <dt>{ar.phone}</dt>
            <dd>{contact.phone}</dd>
            <dt>{ar.whatsapp}</dt>
            <dd>{contact.whatsapp ?? "—"}</dd>
            <dt>{ar.sellerName}</dt>
            <dd>{contact.seller_name}</dd>
          </dl>
        )}
      </section>

      <section className="card stack">
        <h2>{ar.viewingsTitle}</h2>
        {viewings.length === 0 ? (
          <p className="muted">{ar.noViewings}</p>
        ) : (
          <div className="stack">
            {viewings.map((viewing) => (
              <div className="card stack" key={viewing.id} style={{ background: "var(--surface-2)" }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <span>
                    {ar.requestedTime}: {formatDate(viewing.requested_time)}
                  </span>
                  <StatusBadge
                    label={viewingStatusLabels[viewing.status]}
                    accent={viewing.status === "completed"}
                  />
                </div>
                {viewing.scheduled_time && (
                  <span>
                    {ar.scheduledTime}: {formatDate(viewing.scheduled_time)}
                  </span>
                )}
                {viewing.note && <span className="muted small">{viewing.note}</span>}
                {(viewing.status === "requested" || viewing.status === "scheduled") && (
                  <div>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => cancelViewing(viewing.id)}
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
        {inquiry.status === "approved" && dealActive && (
          <form onSubmit={requestViewing}>
            <Field label={ar.requestedTime} hint={ar.viewingTimeFutureNote}>
              <input
                type="datetime-local"
                required
                value={viewingTime}
                onChange={(e) => setViewingTime(e.target.value)}
                disabled={busy}
              />
            </Field>
            <Field label={ar.viewingNote} hint={ar.inquiryHint}>
              <input
                type="text"
                value={viewingNote}
                onChange={(e) => setViewingNote(e.target.value)}
                disabled={busy}
              />
            </Field>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {ar.requestViewing}
            </button>
          </form>
        )}
      </section>

      {deal && (
        <section className="card stack">
          <h2>{ar.dealTitle}</h2>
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
          {dealActive && (
            <button type="button" className="btn" onClick={cancelDeal} disabled={busy}>
              {ar.dealCancel}
            </button>
          )}
        </section>
      )}
    </div>
  );
}
