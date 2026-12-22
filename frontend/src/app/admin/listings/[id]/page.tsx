"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import AdminNav from "@/components/AdminNav";
import ConfirmDialog from "@/components/ConfirmDialog";
import { ArrowLeftIcon, DocumentIcon, ImageIcon } from "@/components/Icons";
import { NextStep } from "@/components/Progress";
import {
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  StatusBadge,
} from "@/components/PageState";
import { toast } from "@/components/Toast";
import { ApiError, api, downloadBlob, errorMessage, openBlob } from "@/lib/api";
import { formatBytes, formatDate, formatPrice } from "@/lib/format";
import {
  docTypeLabels,
  fileStatusLabels,
  inquiryStatusLabels,
  listingStatusLabels,
  suspendedReasonLabels,
} from "@/lib/labels";
import { ar } from "@/lib/strings";
import type {
  AdminInquiryView,
  DocumentPublic,
  ListingManage,
  ListingStatus,
  PhotoPublic,
} from "@/lib/types";
import { useSession } from "@/lib/useSession";

type ConfirmState =
  | { kind: "reject" | "suspend" | "restore" | "end" }
  | { kind: "docReject"; id: number }
  | { kind: "photoReject"; id: number }
  | { kind: "blockInquiry"; id: number }
  | null;

function statusTone(status: ListingStatus) {
  if (status === "verified") return "verified" as const;
  if (status === "pending") return "warn" as const;
  if (status === "rejected" || status === "suspended") return "danger" as const;
  return "neutral" as const;
}

export default function AdminListingReviewPage() {
  const params = useParams<{ id: string }>();
  const listingId = Number(params.id);
  const { loading: sessionLoading, user, isAdmin } = useSession({ requireAuth: true, adminOnly: true });

  const [listing, setListing] = useState<ListingManage | null>(null);
  const [documents, setDocuments] = useState<DocumentPublic[]>([]);
  const [photos, setPhotos] = useState<PhotoPublic[]>([]);
  const [inquiries, setInquiries] = useState<AdminInquiryView[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");
  const [confirm, setConfirm] = useState<ConfirmState>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [allListings, docList, photoList, inquiryList] = await Promise.all([
        // /admin/listings returns the private fields needed for review; /listings/{id} is public only.
        api<ListingManage[]>("/admin/listings"),
        api<DocumentPublic[]>(`/admin/listings/${listingId}/documents`),
        api<PhotoPublic[]>(`/admin/listings/${listingId}/photos`),
        api<AdminInquiryView[]>(`/listings/${listingId}/inquiries`),
      ]);
      const item = allListings.find((entry) => entry.id === listingId) ?? null;
      if (!item) throw new ApiError(404, "NOT_FOUND", ar.notFoundText);
      setListing(item);
      setDocuments(docList);
      setPhotos(photoList);
      setInquiries(inquiryList);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [listingId]);

  useEffect(() => {
    if (!sessionLoading && user && isAdmin && Number.isFinite(listingId)) void load();
  }, [sessionLoading, user, isAdmin, listingId, load]);

  async function runAction(action: () => Promise<void>) {
    setBusy(true);
    setActionError(null);
    try {
      await action();
      setConfirm(null);
      toast(ar.actionDone);
      await load();
    } catch (err) {
      setActionError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  async function listingAction(action: "verify" | "reject" | "suspend" | "restore" | "end") {
    await runAction(async () => {
      if (action === "reject") {
        await api(`/admin/listings/${listingId}/reject`, {
          method: "POST",
          body: { note: note.trim() ? note.trim() : null },
        });
      } else {
        await api(`/admin/listings/${listingId}/${action}`, { method: "POST" });
      }
    });
  }

  async function reviewDocument(id: number, decision: "approve" | "reject") {
    await runAction(async () => {
      await api(`/admin/documents/${id}/review`, {
        method: "POST",
        body: { decision, note: note.trim() ? note.trim() : null },
      });
    });
  }

  async function reviewPhoto(id: number, decision: "approve" | "reject") {
    await runAction(async () => {
      await api(`/admin/photos/${id}/review`, {
        method: "POST",
        body: { decision, note: note.trim() ? note.trim() : null },
      });
    });
  }

  async function blockInquiry(id: number) {
    await runAction(async () => {
      await api(`/admin/inquiries/${id}/block`, { method: "POST" });
    });
  }

  async function openFile(path: string) {
    setActionError(null);
    try {
      openBlob(await downloadBlob(path));
    } catch (err) {
      setActionError(errorMessage(err));
    }
  }

  if (sessionLoading || (user && loading)) {
    return (
      <div className="page">
        <LoadingState />
      </div>
    );
  }
  if (!user) return <div className="page"><ErrorState message={ar.loginRequired} /></div>;
  if (!isAdmin) return <div className="page"><ErrorState message={ar.forbiddenMessage} /></div>;
  if (error || !listing) {
    return (
      <div className="page stack">
        <ErrorState message={error ?? ar.notFoundText} onRetry={load} />
        <Link href="/admin/listings" className="back-link">
          <ArrowLeftIcon width={16} height={16} />
          {ar.adminListings}
        </Link>
      </div>
    );
  }

  const canReview = listing.status === "pending";
  const canSuspend = listing.status === "verified";
  const canRestoreOrEnd = listing.status === "suspended";

  let nextTitle: string = ar.noActionNeeded;
  let nextText: string | undefined;
  if (canReview) {
    nextTitle = ar.verifyAction + " / " + ar.reject;
    nextText = ar.adminListingsLead;
  } else if (canSuspend) {
    nextTitle = ar.suspendListing;
    nextText = ar.suspendConfirmMsg;
  } else if (canRestoreOrEnd) {
    nextTitle = ar.restoreListing + " / " + ar.endSuspended;
    nextText = ar.endConfirmMsg;
  }

  let dialog: { title: string; message: string; label: string; danger: boolean; run: () => void } | null = null;
  if (confirm?.kind === "reject") {
    dialog = { title: ar.rejectListingConfirmTitle, message: ar.rejectListingConfirmMsg, label: ar.reject, danger: true, run: () => void listingAction("reject") };
  } else if (confirm?.kind === "suspend") {
    dialog = { title: ar.suspendConfirmTitle, message: ar.suspendConfirmMsg, label: ar.suspendListing, danger: true, run: () => void listingAction("suspend") };
  } else if (confirm?.kind === "restore") {
    dialog = { title: ar.restoreListingConfirmTitle, message: ar.restoreListingConfirmMsg, label: ar.restoreListing, danger: false, run: () => void listingAction("restore") };
  } else if (confirm?.kind === "end") {
    dialog = { title: ar.endConfirmTitle, message: ar.endConfirmMsg, label: ar.endSuspended, danger: true, run: () => void listingAction("end") };
  } else if (confirm?.kind === "docReject") {
    dialog = { title: ar.rejectConfirmTitle, message: ar.rejectConfirmMsg, label: ar.rejectDocument, danger: true, run: () => void reviewDocument(confirm.id, "reject") };
  } else if (confirm?.kind === "photoReject") {
    dialog = { title: ar.rejectConfirmTitle, message: ar.rejectConfirmMsg, label: ar.rejectPhoto, danger: true, run: () => void reviewPhoto(confirm.id, "reject") };
  } else if (confirm?.kind === "blockInquiry") {
    dialog = { title: ar.blockInquiryConfirmTitle, message: ar.blockInquiryConfirmMsg, label: ar.blockInquiry, danger: true, run: () => void blockInquiry(confirm.id) };
  }

  return (
    <div className="page stack">
      <PageHeader
        title={`مراجعة الإعلان #${listing.id}`}
        subtitle={`${listing.area} — ${formatPrice(listing.price)}`}
        back={
          <Link href="/admin/listings" className="back-link">
            <ArrowLeftIcon width={16} height={16} />
            {ar.adminListings}
          </Link>
        }
        actions={
          <StatusBadge label={listingStatusLabels[listing.status]} tone={statusTone(listing.status)} />
        }
      />
      <AdminNav />

      {actionError && <ErrorState message={actionError} />}
      {listing.suspended_reason && (
        <div className="panel-note panel-note-danger">
          {ar.suspendedReasonLabel}:{" "}
          {suspendedReasonLabels[listing.suspended_reason] ?? listing.suspended_reason}
        </div>
      )}

      <section className="card stack-sm">
        <NextStep who={ar.whoAdmin} title={nextTitle} text={nextText} />
        <h2>{ar.listingTitle}</h2>
        <dl className="kv">
          <dt>{ar.areaLabel}</dt>
          <dd>{listing.area}</dd>
          <dt>{ar.priceLabel}</dt>
          <dd>
            <span className="ltr">{listing.price.toLocaleString("en-US")}</span> جنيه
          </dd>
          <dt>{ar.sizeLabel}</dt>
          <dd>{listing.size_sqm} م²</dd>
          <dt>{ar.summaryLabel}</dt>
          <dd style={{ whiteSpace: "pre-wrap" }}>{listing.summary}</dd>
          <dt>{ar.pharmacyName}</dt>
          <dd>{listing.private.pharmacy_name}</dd>
          <dt>{ar.exactAddress}</dt>
          <dd>{listing.private.exact_address}</dd>
          <dt>{ar.phone}</dt>
          <dd className="ltr">{listing.private.phone}</dd>
          <dt>{ar.whatsapp}</dt>
          <dd className="ltr">{listing.private.whatsapp ?? "—"}</dd>
          <dt>{ar.verificationUpdated}</dt>
          <dd>{formatDate(listing.updated_at)}</dd>
        </dl>

        {(canReview || canSuspend || canRestoreOrEnd) && (
          <>
            <Field label={ar.reviewNoteLabel} htmlFor="admin-note" hint={ar.reviewNoteHint} optional>
              <input
                id="admin-note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                disabled={busy}
              />
            </Field>
            <div className="row">
              {canReview && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void listingAction("verify")}
                    disabled={busy}
                  >
                    {ar.verifyAction}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setConfirm({ kind: "reject" })}
                    disabled={busy}
                  >
                    {ar.reject}
                  </button>
                </>
              )}
              {canSuspend && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => setConfirm({ kind: "suspend" })}
                  disabled={busy}
                >
                  {ar.suspendListing}
                </button>
              )}
              {canRestoreOrEnd && (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void listingAction("restore")}
                    disabled={busy}
                  >
                    {ar.restoreListing}
                  </button>
                  <button
                    type="button"
                    className="btn btn-danger"
                    onClick={() => setConfirm({ kind: "end" })}
                    disabled={busy}
                  >
                    {ar.endSuspended}
                  </button>
                </>
              )}
            </div>
          </>
        )}
      </section>

      <section className="card stack-sm">
        <div className="card-head">
          <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <DocumentIcon width={20} height={20} />
            {ar.documentsTitle}
          </h2>
          <span className="listing-count">{documents.length}</span>
        </div>
        {documents.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            {ar.noDocuments}
          </p>
        ) : (
          documents.map((doc) => (
            <div className="card-nested stack-sm" key={doc.id}>
              <div className="row-between">
                <span>
                  {docTypeLabels[doc.doc_type] ?? doc.doc_type} — {formatBytes(doc.size_bytes)}
                </span>
                <StatusBadge
                  label={fileStatusLabels[doc.status]}
                  tone={doc.status === "approved" ? "verified" : doc.status === "rejected" ? "danger" : "warn"}
                />
              </div>
              {doc.note && <span className="muted small">{doc.note}</span>}
              <div className="table-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => openFile(`/documents/${doc.id}/file`)}
                >
                  {ar.downloadDocument}
                </button>
                {doc.status === "pending" && (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => void reviewDocument(doc.id, "approve")}
                      disabled={busy}
                    >
                      {ar.approveDocument}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => setConfirm({ kind: "docReject", id: doc.id })}
                      disabled={busy}
                    >
                      {ar.rejectDocument}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      <section className="card stack-sm">
        <div className="card-head">
          <h2 style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ImageIcon width={20} height={20} />
            {ar.photos}
          </h2>
          <span className="listing-count">{photos.length}</span>
        </div>
        {photos.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            {ar.noUploadedPhotos}
          </p>
        ) : (
          photos.map((photo) => (
            <div className="card-nested stack-sm" key={photo.id}>
              <div className="row-between">
                <span>{formatBytes(photo.size_bytes)}</span>
                <StatusBadge
                  label={fileStatusLabels[photo.status]}
                  tone={photo.status === "approved" ? "verified" : photo.status === "rejected" ? "danger" : "warn"}
                />
              </div>
              {photo.note && <span className="muted small">{photo.note}</span>}
              <div className="table-actions">
                <button
                  type="button"
                  className="btn btn-sm"
                  onClick={() => openFile(`/photos/${photo.id}/file`)}
                >
                  {ar.viewerTitle}
                </button>
                {photo.status === "pending" && (
                  <>
                    <button
                      type="button"
                      className="btn btn-sm btn-primary"
                      onClick={() => void reviewPhoto(photo.id, "approve")}
                      disabled={busy}
                    >
                      {ar.approvePhoto}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm btn-danger"
                      onClick={() => setConfirm({ kind: "photoReject", id: photo.id })}
                      disabled={busy}
                    >
                      {ar.rejectPhoto}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      <section className="card stack-sm">
        <h2>طلبات الاهتمام</h2>
        {inquiries.length === 0 ? (
          <p className="muted small" style={{ margin: 0 }}>
            {ar.empty}
          </p>
        ) : (
          inquiries.map((inquiry) => (
            <div className="card-nested stack-sm" key={inquiry.id}>
              <div className="row-between">
                <strong>
                  {ar.requestTitle} #{inquiry.id}
                </strong>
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
              <dl className="kv">
                <dt>{ar.buyerName}</dt>
                <dd>{inquiry.buyer_name}</dd>
                <dt>{ar.buyerEmail}</dt>
                <dd className="ltr">{inquiry.buyer_email}</dd>
                <dt>{ar.buyerPhone}</dt>
                <dd className="ltr">{inquiry.buyer_phone ?? "—"}</dd>
                <dt>{ar.buyerMessage}</dt>
                <dd style={{ whiteSpace: "pre-wrap" }}>{inquiry.message}</dd>
                <dt>{ar.inquiryRevealedAt}</dt>
                <dd>{formatDate(inquiry.revealed_at)}</dd>
              </dl>
              {(inquiry.status === "pending" || inquiry.status === "approved") && (
                <div className="row">
                  <button
                    type="button"
                    className="btn btn-sm btn-danger"
                    onClick={() => setConfirm({ kind: "blockInquiry", id: inquiry.id })}
                    disabled={busy}
                  >
                    {ar.blockInquiry}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </section>

      <ConfirmDialog
        open={confirm !== null}
        title={dialog?.title ?? ""}
        message={dialog?.message ?? ""}
        confirmLabel={dialog?.label ?? ""}
        danger={dialog?.danger}
        busy={busy}
        onConfirm={() => dialog?.run()}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
