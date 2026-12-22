"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ErrorState, Field, LoadingState, Notice, StatusBadge } from "@/components/PageState";
import { api, downloadBlob, errorMessage, openBlob } from "@/lib/api";
import { formatBytes, formatDate } from "@/lib/format";
import {
  docTypeLabels,
  fileStatusLabels,
  listingStatusLabels,
  suspendedReasonLabels,
} from "@/lib/labels";
import { ar } from "@/lib/strings";
import type {
  DocumentPublic,
  ListingManage,
  ListingPayload,
  PhotoPublic,
} from "@/lib/types";
import { useSession } from "@/lib/useSession";

const EDITABLE = ["draft", "rejected", "verified"];
const SUBMITTABLE = ["draft", "rejected"];

export default function SellerListingManagePage() {
  const params = useParams<{ id: string }>();
  const listingId = Number(params.id);
  const { loading: sessionLoading, user } = useSession({ requireAuth: true });

  const [listing, setListing] = useState<ListingManage | null>(null);
  const [documents, setDocuments] = useState<DocumentPublic[]>([]);
  const [photos, setPhotos] = useState<PhotoPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({
    area: "",
    price: "",
    size_sqm: "",
    summary: "",
    pharmacy_name: "",
    exact_address: "",
    phone: "",
    whatsapp: "",
  });
  const [docType, setDocType] = useState("license");
  const [docFile, setDocFile] = useState<File | null>(null);
  const [photoFile, setPhotoFile] = useState<File | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [mine, docList, photoList] = await Promise.all([
        api<ListingManage[]>("/listings/mine"),
        api<DocumentPublic[]>(`/listings/${listingId}/documents`),
        api<PhotoPublic[]>(`/listings/${listingId}/photos`),
      ]);
      const found = mine.find((item) => item.id === listingId) ?? null;
      setListing(found);
      setDocuments(docList);
      setPhotos(photoList);
      if (found) {
        setForm({
          area: found.area,
          price: String(found.price),
          size_sqm: String(found.size_sqm),
          summary: found.summary,
          pharmacy_name: found.private.pharmacy_name,
          exact_address: found.private.exact_address,
          phone: found.private.phone,
          whatsapp: found.private.whatsapp ?? "",
        });
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [listingId]);

  useEffect(() => {
    if (!sessionLoading && user && Number.isFinite(listingId)) void load();
  }, [sessionLoading, user, listingId, load]);

  function update(field: keyof typeof form) {
    return (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [field]: event.target.value }));
  }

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

  async function save(event: React.FormEvent) {
    event.preventDefault();
    await runAction(async () => {
      const payload: ListingPayload = {
        listing_type: "sale",
        area: form.area,
        price: Number(form.price),
        size_sqm: Number(form.size_sqm),
        summary: form.summary,
        private: {
          pharmacy_name: form.pharmacy_name,
          exact_address: form.exact_address,
          phone: form.phone,
          whatsapp: form.whatsapp.trim() ? form.whatsapp.trim() : null,
        },
      };
      await api<ListingManage>(`/listings/${listingId}`, {
        method: "PATCH",
        body: payload,
      });
      await load();
    }, ar.listingUpdated);
  }

  async function submitForReview() {
    await runAction(async () => {
      await api(`/listings/${listingId}/submit`, { method: "POST" });
      await load();
    }, ar.submittedToast);
  }

  async function withdraw() {
    await runAction(async () => {
      await api(`/listings/${listingId}/withdraw`, { method: "POST" });
      await load();
    }, ar.listingSaved);
  }

  async function uploadDocument(event: React.FormEvent) {
    event.preventDefault();
    if (!docFile) {
      setActionError("اختر ملف المستند أولًا.");
      return;
    }
    if (docFile.size > 5 * 1024 * 1024) {
      setActionError(ar.fileTooBig);
      return;
    }
    await runAction(async () => {
      const formData = new FormData();
      formData.append("doc_type", docType);
      formData.append("file", docFile);
      await api(`/listings/${listingId}/documents`, { method: "POST", formData });
      setDocFile(null);
      await load();
    }, ar.documentUploaded);
  }

  async function uploadPhoto(event: React.FormEvent) {
    event.preventDefault();
    if (!photoFile) {
      setActionError("اختر صورة أولًا.");
      return;
    }
    if (photoFile.size > 5 * 1024 * 1024) {
      setActionError(ar.fileTooBig);
      return;
    }
    await runAction(async () => {
      const formData = new FormData();
      formData.append("file", photoFile);
      await api(`/listings/${listingId}/photos`, { method: "POST", formData });
      setPhotoFile(null);
      await load();
    }, ar.photoUploaded);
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
  if (!user) {
    return (
      <div className="page">
        <ErrorState message={ar.loginRequired} />
      </div>
    );
  }
  if (error || !listing) {
    return (
      <div className="page stack">
        <ErrorState message={error ?? ar.notFoundText} onRetry={load} />
        <Link href="/seller/listings">{ar.myListings}</Link>
      </div>
    );
  }

  const editable = EDITABLE.includes(listing.status);
  const submittable = SUBMITTABLE.includes(listing.status);

  return (
    <div className="page stack">
      <Link href="/seller/listings" className="small">
        {ar.back}
      </Link>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{ar.manageListing}</h1>
        <StatusBadge
          label={listingStatusLabels[listing.status]}
          accent={listing.status === "verified"}
        />
      </div>
      {notice && <Notice>{notice}</Notice>}
      {actionError && <ErrorState message={actionError} />}
      {listing.status === "verified" && (
        <div className="panel-note small">{ar.materialEditNote}</div>
      )}
      {listing.suspended_reason && (
        <div className="panel-note small">
          {ar.suspendedReasonLabel}:{" "}
          {suspendedReasonLabels[listing.suspended_reason] ?? listing.suspended_reason}
        </div>
      )}

      <div className="row">
        {submittable && (
          <button type="button" className="btn btn-primary" onClick={submitForReview} disabled={busy}>
            {ar.submitForReview}
          </button>
        )}
        {listing.status === "verified" && (
          <button type="button" className="btn" onClick={withdraw} disabled={busy}>
            {ar.withdrawListing}
          </button>
        )}
      </div>

      {editable ? (
        <form onSubmit={save}>
          <section className="card">
            <h2>{ar.publicFields}</h2>
            <Field label={ar.areaLabel}>
              <input required minLength={2} maxLength={120} value={form.area} onChange={update("area")} disabled={busy} />
            </Field>
            <Field label={`${ar.priceLabel} (جنيه)`}>
              <input type="number" required min={1} value={form.price} onChange={update("price")} disabled={busy} />
            </Field>
            <Field label={`${ar.sizeLabel} (م²)`}>
              <input type="number" required min={1} value={form.size_sqm} onChange={update("size_sqm")} disabled={busy} />
            </Field>
            <Field label={ar.summaryLabel} hint={ar.inquiryHint}>
              <textarea required minLength={10} maxLength={2000} value={form.summary} onChange={update("summary")} disabled={busy} />
            </Field>
          </section>
          <section className="card" style={{ marginTop: 14 }}>
            <h2>{ar.privateFields}</h2>
            <Field label={ar.pharmacyName}>
              <input required maxLength={150} value={form.pharmacy_name} onChange={update("pharmacy_name")} disabled={busy} />
            </Field>
            <Field label={ar.exactAddress}>
              <input required minLength={5} maxLength={300} value={form.exact_address} onChange={update("exact_address")} disabled={busy} />
            </Field>
            <Field label={ar.phone}>
              <input required minLength={5} maxLength={30} type="tel" value={form.phone} onChange={update("phone")} disabled={busy} />
            </Field>
            <Field label="واتساب (اختياري)">
              <input maxLength={30} type="tel" value={form.whatsapp} onChange={update("whatsapp")} disabled={busy} />
            </Field>
          </section>
          <div className="row" style={{ marginTop: 14 }}>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? ar.loading : ar.saveListing}
            </button>
          </div>
        </form>
      ) : (
        <section className="card stack">
          <h2>{ar.listingTitle}</h2>
          <dl className="kv">
            <dt>{ar.areaLabel}</dt>
            <dd>{listing.area}</dd>
            <dt>{ar.priceLabel}</dt>
            <dd>{listing.price.toLocaleString("en-US")} جنيه</dd>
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
          </dl>
          <p className="muted small">لا يمكن تعديل الإعلان في حالته الحالية.</p>
        </section>
      )}

      <section className="card stack">
        <h2>{ar.documentsTitle}</h2>
        {documents.length === 0 ? (
          <p className="muted">{ar.noDocuments}</p>
        ) : (
          <div className="stack">
            {documents.map((doc) => (
              <div className="card stack" key={doc.id} style={{ background: "var(--surface-2)" }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <span>
                    {docTypeLabels[doc.doc_type] ?? doc.doc_type} — {formatBytes(doc.size_bytes)}
                  </span>
                  <StatusBadge
                    label={fileStatusLabels[doc.status]}
                    accent={doc.status === "approved"}
                  />
                </div>
                {doc.note && <span className="muted small">{doc.note}</span>}
                <span className="muted small">{formatDate(doc.uploaded_at)}</span>
                <div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => openFile(`/documents/${doc.id}/file`)}
                  >
                    {ar.downloadDocument}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {editable && (
          <form onSubmit={uploadDocument}>
            <Field label={ar.docTypeLabel}>
              <select value={docType} onChange={(e) => setDocType(e.target.value)} disabled={busy}>
                {Object.entries(docTypeLabels).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={ar.chooseFile} hint={ar.proofFileHint}>
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                disabled={busy}
              />
            </Field>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {ar.uploadDocument}
            </button>
          </form>
        )}
      </section>

      <section className="card stack">
        <h2>{ar.photos}</h2>
        {photos.length === 0 ? (
          <p className="muted">{ar.noUploadedPhotos}</p>
        ) : (
          <div className="stack">
            {photos.map((photo) => (
              <div className="card stack" key={photo.id} style={{ background: "var(--surface-2)" }}>
                <div className="row" style={{ justifyContent: "space-between" }}>
                  <span>{formatBytes(photo.size_bytes)}</span>
                  <StatusBadge
                    label={fileStatusLabels[photo.status]}
                    accent={photo.status === "approved"}
                  />
                </div>
                {photo.note && <span className="muted small">{photo.note}</span>}
                <div>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => openFile(`/photos/${photo.id}/file`)}
                  >
                    {ar.viewerTitle}
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
        {editable && (
          <form onSubmit={uploadPhoto}>
            <p className="muted small">{ar.photoSizeNote}</p>
            <Field label={ar.chooseFile} hint="JPG أو PNG حتى 5 ميجابايت">
              <input
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                disabled={busy}
              />
            </Field>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {ar.uploadPhoto}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
