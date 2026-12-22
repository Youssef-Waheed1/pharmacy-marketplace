"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ErrorState, Field, LoadingState, Notice, StatusBadge } from "@/components/PageState";
import { api, downloadBlob, errorMessage, openBlob } from "@/lib/api";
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
  PhotoPublic,
} from "@/lib/types";
import { useSession } from "@/lib/useSession";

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
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [item, docList, photoList, inquiryList] = await Promise.all([
        api<ListingManage>(`/listings/${listingId}`),
        api<DocumentPublic[]>(`/admin/listings/${listingId}/documents`),
        api<PhotoPublic[]>(`/admin/listings/${listingId}/photos`),
        api<AdminInquiryView[]>(`/listings/${listingId}/inquiries`),
      ]);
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
    setNotice(null);
    try {
      await action();
      setNotice(ar.actionDone);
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
        <Link href="/admin/listings">{ar.adminListings}</Link>
      </div>
    );
  }

  const canReview = listing.status === "pending";
  const canSuspend = listing.status === "verified";
  const canRestoreOrEnd = listing.status === "suspended";

  return (
    <div className="page stack">
      <Link href="/admin/listings" className="small">
        {ar.back}
      </Link>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>مراجعة الإعلان #{listing.id}</h1>
        <StatusBadge
          label={listingStatusLabels[listing.status]}
          accent={listing.status === "verified"}
        />
      </div>
      {notice && <Notice>{notice}</Notice>}
      {actionError && <ErrorState message={actionError} />}
      {listing.suspended_reason && (
        <div className="panel-note small">
          {ar.suspendedReasonLabel}:{" "}
          {suspendedReasonLabels[listing.suspended_reason] ?? listing.suspended_reason}
        </div>
      )}

      <section className="card stack">
        <h2>{ar.listingTitle}</h2>
        <dl className="kv">
          <dt>{ar.areaLabel}</dt>
          <dd>{listing.area}</dd>
          <dt>{ar.priceLabel}</dt>
          <dd>{formatPrice(listing.price)}</dd>
          <dt>{ar.sizeLabel}</dt>
          <dd>{listing.size_sqm} م²</dd>
          <dt>{ar.summaryLabel}</dt>
          <dd style={{ whiteSpace: "pre-wrap" }}>{listing.summary}</dd>
          <dt>{ar.pharmacyName}</dt>
          <dd>{listing.private.pharmacy_name}</dd>
          <dt>{ar.exactAddress}</dt>
          <dd>{listing.private.exact_address}</dd>
          <dt>{ar.phone}</dt>
          <dd>{listing.private.phone}</dd>
          <dt>{ar.whatsapp}</dt>
          <dd>{listing.private.whatsapp ?? "—"}</dd>
          <dt>آخر تحديث</dt>
          <dd>{formatDate(listing.updated_at)}</dd>
        </dl>
        <Field label={ar.reviewNote}>
          <input value={note} onChange={(e) => setNote(e.target.value)} disabled={busy} />
        </Field>
        <div className="row">
          {canReview && (
            <>
              <button type="button" className="btn btn-primary" onClick={() => listingAction("verify")} disabled={busy}>
                {ar.verifyAction}
              </button>
              <button type="button" className="btn" onClick={() => listingAction("reject")} disabled={busy}>
                {ar.reject}
              </button>
            </>
          )}
          {canSuspend && (
            <button type="button" className="btn" onClick={() => listingAction("suspend")} disabled={busy}>
              {ar.suspendListing}
            </button>
          )}
          {canRestoreOrEnd && (
            <>
              <button type="button" className="btn btn-primary" onClick={() => listingAction("restore")} disabled={busy}>
                {ar.restoreListing}
              </button>
              <button type="button" className="btn" onClick={() => listingAction("end")} disabled={busy}>
                {ar.endSuspended}
              </button>
            </>
          )}
        </div>
      </section>

      <section className="card stack">
        <h2>{ar.documentsTitle}</h2>
        {documents.length === 0 ? (
          <p className="muted">{ar.noDocuments}</p>
        ) : (
          documents.map((doc) => (
            <div className="card stack" key={doc.id} style={{ background: "var(--surface-2)" }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span>
                  {docTypeLabels[doc.doc_type] ?? doc.doc_type} — {formatBytes(doc.size_bytes)}
                </span>
                <StatusBadge label={fileStatusLabels[doc.status]} accent={doc.status === "approved"} />
              </div>
              {doc.note && <span className="muted small">{doc.note}</span>}
              <div className="row">
                <button type="button" className="btn btn-sm" onClick={() => openFile(`/documents/${doc.id}/file`)}>
                  {ar.downloadDocument}
                </button>
                {doc.status === "pending" && (
                  <>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => reviewDocument(doc.id, "approve")} disabled={busy}>
                      {ar.approveDocument}
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => reviewDocument(doc.id, "reject")} disabled={busy}>
                      {ar.rejectDocument}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      <section className="card stack">
        <h2>{ar.photos}</h2>
        {photos.length === 0 ? (
          <p className="muted">{ar.noUploadedPhotos}</p>
        ) : (
          photos.map((photo) => (
            <div className="card stack" key={photo.id} style={{ background: "var(--surface-2)" }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <span>{formatBytes(photo.size_bytes)}</span>
                <StatusBadge label={fileStatusLabels[photo.status]} accent={photo.status === "approved"} />
              </div>
              <div className="row">
                <button type="button" className="btn btn-sm" onClick={() => openFile(`/photos/${photo.id}/file`)}>
                  {ar.viewerTitle}
                </button>
                {photo.status === "pending" && (
                  <>
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => reviewPhoto(photo.id, "approve")} disabled={busy}>
                      {ar.approvePhoto}
                    </button>
                    <button type="button" className="btn btn-sm" onClick={() => reviewPhoto(photo.id, "reject")} disabled={busy}>
                      {ar.rejectPhoto}
                    </button>
                  </>
                )}
              </div>
            </div>
          ))
        )}
      </section>

      <section className="card stack">
        <h2>طلبات الاهتمام</h2>
        {inquiries.length === 0 ? (
          <p className="muted">{ar.empty}</p>
        ) : (
          inquiries.map((inquiry) => (
            <div className="card stack" key={inquiry.id} style={{ background: "var(--surface-2)" }}>
              <div className="row" style={{ justifyContent: "space-between" }}>
                <strong>طلب #{inquiry.id}</strong>
                <StatusBadge label={inquiryStatusLabels[inquiry.status]} accent={inquiry.status === "approved"} />
              </div>
              <dl className="kv">
                <dt>{ar.buyerName}</dt>
                <dd>{inquiry.buyer_name}</dd>
                <dt>{ar.buyerEmail}</dt>
                <dd>{inquiry.buyer_email}</dd>
                <dt>{ar.buyerPhone}</dt>
                <dd>{inquiry.buyer_phone ?? "—"}</dd>
                <dt>{ar.buyerMessage}</dt>
                <dd style={{ whiteSpace: "pre-wrap" }}>{inquiry.message}</dd>
                <dt>{ar.inquiryRevealedAt}</dt>
                <dd>{formatDate(inquiry.revealed_at)}</dd>
              </dl>
              {(inquiry.status === "pending" || inquiry.status === "approved") && (
                <div>
                  <button type="button" className="btn btn-sm" onClick={() => blockInquiry(inquiry.id)} disabled={busy}>
                    {ar.blockInquiry}
                  </button>
                </div>
              )}
            </div>
          ))
        )}
      </section>
    </div>
  );
}
