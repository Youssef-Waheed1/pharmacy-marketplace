"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeftIcon, LockIcon } from "@/components/Icons";
import ConfirmDialog from "@/components/ConfirmDialog";
import {
  Checklist,
  NextStep,
  Stepper,
  type CheckItem,
  type Step,
} from "@/components/Progress";
import { Field, PageHeader, StatusBadge, ErrorState, LoadingState } from "@/components/PageState";
import { toast } from "@/components/Toast";
import { api, errorMessage } from "@/lib/api";
import { defaultFutureInput, formatDate, localInputToIso } from "@/lib/format";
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
  DealState,
  InquiryBuyerView,
  ViewingPublic,
} from "@/lib/types";
import { useSession } from "@/lib/useSession";
import ModeNotice from "@/components/ModeNotice";

const ACTIVE_DEAL_STATES: DealState[] = ["interest", "viewing", "negotiation", "agreed", "license_transfer"];
const DEAL_ORDER: DealState[] = ["interest", "viewing", "negotiation", "agreed", "license_transfer", "closed"];

type ConfirmKind =
  | { kind: "withdraw" }
  | { kind: "cancelDeal" }
  | { kind: "cancelViewing"; viewingId: number };

function statusTone(status: InquiryBuyerView["status"]) {
  if (status === "approved") return "verified" as const;
  if (status === "pending") return "warn" as const;
  if (status === "rejected" || status === "blocked") return "danger" as const;
  return "neutral" as const;
}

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
  const [busy, setBusy] = useState(false);
  const [viewingTime, setViewingTime] = useState(defaultFutureInput(3));
  const [viewingNote, setViewingNote] = useState("");
  const [viewingError, setViewingError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState<ConfirmKind | null>(null);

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
    try {
      await action();
      if (success) toast(success);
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
      setConfirm(null);
      await load();
    }, ar.withdrawnToast);
  }

  async function requestViewing(event: React.FormEvent) {
    event.preventDefault();
    if (!viewingTime) {
      setViewingError(ar.viewingTimeFutureNote);
      return;
    }
    setViewingError(null);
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
      setConfirm(null);
      await load();
    }, ar.viewingUpdatedToast);
  }

  async function cancelDeal() {
    if (!inquiry?.deal_id) return;
    await runAction(async () => {
      await api(`/deals/${inquiry.deal_id}/cancel`, { method: "POST" });
      setConfirm(null);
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
        <Link href="/inquiries" className="back-link">
          <ArrowLeftIcon width={16} height={16} />
          {ar.myInquiries}
        </Link>
      </div>
    );
  }
  if (!inquiry) {
    return (
      <div className="page stack">
        <ErrorState message={ar.notFoundInquiry} />
        <Link href="/inquiries" className="back-link">
          <ArrowLeftIcon width={16} height={16} />
          {ar.myInquiries}
        </Link>
      </div>
    );
  }

  const dealActive = deal !== null && ACTIVE_DEAL_STATES.includes(deal.state);
  const agreementAccepted = inquiry.agreement_status === "accepted";
  const stopped = inquiry.status === "rejected" || inquiry.status === "withdrawn" || inquiry.status === "blocked";

  // Journey: request -> agreement -> seller decision -> active deal -> contact reveal
  const journeySteps: Step[] = [
    { label: ar.stepRequest, state: "done" },
    {
      label: ar.stepAgreement,
      state: agreementAccepted
        ? "done"
        : inquiry.status === "pending" || inquiry.status === "approved"
          ? "current"
          : "todo",
    },
    {
      label: ar.stepSellerDecision,
      state:
        inquiry.status === "approved"
          ? "done"
          : inquiry.status === "pending"
            ? agreementAccepted
              ? "current"
              : "todo"
            : inquiry.status === "blocked" || inquiry.status === "rejected" || inquiry.status === "withdrawn"
              ? "cancelled"
              : "todo",
      note: inquiry.status === "pending" ? inquiryStatusLabels.pending : undefined,
    },
    {
      label: ar.stepDeal,
      state: deal
        ? deal.state === "cancelled"
          ? "cancelled"
          : "done"
        : inquiry.status === "approved"
          ? "current"
          : "todo",
    },
    {
      label: ar.stepReveal,
      state:
        contact || inquiry.revealed_at
          ? "done"
          : inquiry.status === "approved" && revealMissing === null
            ? "current"
            : "todo",
    },
  ];

  // Reveal conditions, each shown with met/missing text
  const revealConditions: CheckItem[] = [
    { label: "الطلب غير محظور", ok: inquiry.status !== "blocked" },
    { label: "حسابك موثق كصيدلي مشتري", ok: buyerVerified },
    { label: "البائع وافق على طلب الاهتمام", ok: inquiry.status === "approved" },
    { label: "تم قبول اتفاقية العمولة", ok: agreementAccepted },
    {
      label: "توجد صفقة نشطة غير ملغاة",
      ok: deal !== null && deal.state !== "cancelled" && deal.state !== "closed",
    },
    { label: "الإعلان ما زال متاحًا", ok: deal?.state !== "closed" },
  ];
  let currentMarked = false;
  const markedConditions = revealConditions.map((item) => {
    if (!item.ok && !currentMarked) {
      currentMarked = true;
      return { ...item, current: true };
    }
    return item;
  });

  // Who must act next
  let nextWho: string = ar.whoYou;
  let nextTitle: string = ar.noActionNeeded;
  let nextText: string | undefined;
  if (inquiry.status === "blocked") {
    nextWho = ar.whoAdmin;
    nextTitle = ar.revealSupport;
  } else if (inquiry.status === "pending" && !agreementAccepted) {
    nextWho = ar.whoYou;
    nextTitle = ar.acceptAgreement;
    nextText = ar.agreementText;
  } else if (inquiry.status === "pending") {
    nextWho = ar.whoSeller;
    nextTitle = inquiryStatusLabels.pending;
    nextText = ar.revealMissingInquiryApproved;
  } else if ((inquiry.status === "rejected" || inquiry.status === "withdrawn") && !deal) {
    nextWho = ar.whoYou;
    nextTitle = inquiryStatusLabels[inquiry.status];
  } else if (inquiry.status === "approved" && !deal) {
    nextWho = ar.whoAdmin;
    nextTitle = ar.revealMissingDeal;
  } else if (deal && dealActive) {
    if (!contact && revealMissing !== null) {
      nextWho = ar.whoYou;
      nextTitle = revealMissing;
    } else if (!contact && revealMissing === null) {
      nextWho = ar.whoYou;
      nextTitle = ar.revealButton;
      nextText = ar.revealReady;
    } else if (deal.state === "interest" || deal.state === "viewing") {
      nextWho = ar.whoSeller;
      nextTitle = `${ar.dealAdvanceBtn}: ${dealStateLabels[dealNextState[deal.state]!]}`;
      nextText = dealStateLabels[deal.state];
    } else if (dealNextState[deal.state]) {
      nextWho = ar.whoSeller;
      nextTitle = `${ar.dealAdvanceBtn}: ${dealStateLabels[dealNextState[deal.state]!]}`;
    } else {
      nextWho = ar.whoBoth;
      nextTitle = ar.noActionNeeded;
    }
  } else if (deal?.state === "closed") {
    nextWho = ar.whoBoth;
    nextTitle = ar.dealClosedNote;
  } else if (deal?.state === "cancelled") {
    nextWho = ar.whoBoth;
    nextTitle = ar.dealCancelledNote;
    nextText = deal.cancel_reason ? cancelReasonLabels[deal.cancel_reason] ?? deal.cancel_reason : undefined;
  }

  const dealCurrentIndex = deal ? DEAL_ORDER.indexOf(deal.state) : -1;

  return (
    <div className="page stack">
      <ModeNotice required="buyer" />
      <PageHeader
        title={ar.inquiryDetailsTitle}
        back={
          <Link href="/inquiries" className="back-link">
            <ArrowLeftIcon width={16} height={16} />
            {ar.myInquiries}
          </Link>
        }
        actions={
          <StatusBadge label={inquiryStatusLabels[inquiry.status]} tone={statusTone(inquiry.status)} />
        }
      />

      {actionError && <ErrorState message={actionError} />}

      {/* Current step, next step, who must act */}
      <section className="card stack-sm" aria-label={ar.inquiryStatusLabel}>
        <h2 style={{ margin: 0 }}>{ar.inquiryStatusLabel}</h2>
        <Stepper steps={journeySteps} label={ar.whatNext} />
        <NextStep who={nextWho} title={nextTitle} text={nextText} />
      </section>

      {/* Reveal: conditions checklist + button + contact data */}
      <section
        className={`card stack-sm reveal-card${
          revealMissing === null && !contact ? " is-unlocked" : ""
        }`}
      >
        <div className="card-head">
          <h2>{ar.revealTitle}</h2>
          {contact ? (
            <StatusBadge label={ar.revealDone} tone="verified" />
          ) : (
            <StatusBadge label={ar.contactLockedTitle} />
          )}
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          {ar.revealConditionsLead}
        </p>
        <Checklist items={markedConditions} />
        {inquiry.status === "blocked" && (
          <div className="panel-note panel-note-danger">{ar.revealSupport}</div>
        )}
        {!contact && inquiry.status !== "blocked" && revealMissing && (
          <p className="field-hint" style={{ margin: 0 }}>
            {ar.whatNext}: {revealMissing}
          </p>
        )}
        <div className="row">
          <button
            type="button"
            className="btn btn-primary"
            onClick={revealContact}
            disabled={busy || revealMissing !== null}
          >
            <LockIcon width={18} height={18} />
            {busy ? ar.revealFetching : ar.revealButton}
          </button>
        </div>
        {contact && (
          <div className="card-nested reveal-panel">
            <dl className="kv">
              <dt>{ar.pharmacyName}</dt>
              <dd>{contact.pharmacy_name}</dd>
              <dt>{ar.exactAddress}</dt>
              <dd>{contact.exact_address}</dd>
              <dt>{ar.phone}</dt>
              <dd className="ltr">{contact.phone}</dd>
              <dt>{ar.whatsapp}</dt>
              <dd className="ltr">{contact.whatsapp ?? "—"}</dd>
              <dt>{ar.sellerName}</dt>
              <dd>{contact.seller_name}</dd>
            </dl>
          </div>
        )}
      </section>

      {/* Agreement */}
      <section className="card stack-sm">
        <div className="card-head">
          <h2>{ar.agreementCardTitle}</h2>
          <StatusBadge
            label={agreementLabels[inquiry.agreement_status]}
            tone={agreementAccepted ? "verified" : "warn"}
          />
        </div>
        {agreementAccepted ? (
          <p className="muted small" style={{ margin: 0 }}>
            {ar.agreementAcceptedText}
          </p>
        ) : inquiry.status === "pending" ? (
          <>
            <p className="muted small" style={{ margin: 0 }}>
              {ar.agreementText}
            </p>
            <div className="row">
              <button type="button" className="btn btn-primary" onClick={acceptAgreement} disabled={busy}>
                {ar.acceptAgreement}
              </button>
            </div>
          </>
        ) : (
          <p className="muted small" style={{ margin: 0 }}>
            {ar.agreementUnavailable}
          </p>
        )}
      </section>

      {/* Deal */}
      {deal && (
        <section className="card stack-sm">
          <div className="card-head">
            <h2>{ar.dealTitle}</h2>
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
                <>
                  {" "}
                  {cancelReasonLabels[deal.cancel_reason] ?? deal.cancel_reason}
                </>
              )}
            </div>
          )}
          <dl className="kv">
            <dt>{ar.dealStateLabel}</dt>
            <dd>{dealStateLabels[deal.state]}</dd>
            {dealNextState[deal.state] && deal.state !== "cancelled" && (
              <>
                <dt>{ar.whatNext}</dt>
                <dd>{dealStateLabels[dealNextState[deal.state]!]}</dd>
              </>
            )}
          </dl>
          {dealActive && (
            <div className="row">
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setConfirm({ kind: "cancelDeal" })}
                disabled={busy}
              >
                {ar.dealCancel}
              </button>
            </div>
          )}
        </section>
      )}

      {/* Request info */}
      <section className="card stack-sm">
        <h2>{ar.inquiryMeta}</h2>
        <dl className="kv">
          <dt>{ar.inquiryListingArea}</dt>
          <dd>{inquiry.listing_area}</dd>
          <dt>{ar.inquiryListingPrice}</dt>
          <dd>
            <span className="ltr">{inquiry.listing_price.toLocaleString("en-US")}</span> جنيه
          </dd>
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
          <div className="row">
            <button
              type="button"
              className="btn btn-danger"
              onClick={() => setConfirm({ kind: "withdraw" })}
              disabled={busy}
            >
              {ar.withdrawInquiry}
            </button>
          </div>
        )}
      </section>

      {/* Viewings */}
      <section className="card stack-sm">
        <h2>{ar.viewingsTitle}</h2>
        {viewings.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            {ar.noViewings}
          </p>
        ) : (
          <div className="stack-sm">
            {viewings.map((viewing) => (
              <div className="card-nested stack-sm" key={viewing.id}>
                <div className="row-between">
                  <span>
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
                {(viewing.status === "requested" || viewing.status === "scheduled") && (
                  <div className="row">
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => setConfirm({ kind: "cancelViewing", viewingId: viewing.id })}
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

        {inquiry.status === "approved" && dealActive ? (
          <form onSubmit={requestViewing} className="stack-sm" style={{ marginTop: "var(--s2)" }}>
            <h3>{ar.requestViewing}</h3>
            <p className="field-hint" style={{ margin: 0 }}>
              {ar.requestViewingLead}
            </p>
            <Field
              label={ar.requestedTime}
              htmlFor="viewing-time"
              hint={ar.viewingTimeFutureNote}
              error={viewingError}
              required
            >
              <input
                id="viewing-time"
                type="datetime-local"
                required
                value={viewingTime}
                aria-invalid={viewingError ? true : undefined}
                onChange={(e) => {
                  setViewingTime(e.target.value);
                  if (viewingError) setViewingError(null);
                }}
                disabled={busy}
              />
            </Field>
            <Field label={ar.viewingNote} htmlFor="viewing-note" optional>
              <input
                id="viewing-note"
                type="text"
                value={viewingNote}
                onChange={(e) => setViewingNote(e.target.value)}
                disabled={busy}
              />
            </Field>
            <div>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {ar.requestViewing}
              </button>
            </div>
          </form>
        ) : (
          !stopped && (
            <p className="muted small" style={{ margin: 0 }}>
              {ar.whenToRequestViewing}
            </p>
          )
        )}
      </section>

      <ConfirmDialog
        open={confirm?.kind === "withdraw"}
        title={ar.withdrawInquiryConfirm}
        message={ar.withdrawInquiryConfirmMsg}
        confirmLabel={ar.withdrawInquiry}
        danger
        busy={busy}
        onConfirm={withdrawInquiry}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm?.kind === "cancelDeal"}
        title={ar.dealCancelConfirm}
        message={ar.cancelDealConfirmMsg}
        confirmLabel={ar.dealCancel}
        danger
        busy={busy}
        onConfirm={cancelDeal}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm?.kind === "cancelViewing"}
        title={ar.cancelViewingConfirm}
        message={ar.cancelViewingConfirmMsg}
        confirmLabel={ar.cancelViewing}
        danger
        busy={busy}
        onConfirm={() => {
          if (confirm?.kind === "cancelViewing") void cancelViewing(confirm.viewingId);
        }}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
