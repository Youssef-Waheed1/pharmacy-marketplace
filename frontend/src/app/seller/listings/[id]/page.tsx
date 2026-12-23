"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeftIcon, DocumentIcon, ImageIcon } from "@/components/Icons";
import ConfirmDialog from "@/components/ConfirmDialog";
import { NextStep, Stepper, type Step } from "@/components/Progress";
import {
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  StatusBadge,
} from "@/components/PageState";
import { toast } from "@/components/Toast";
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
  ListingStatus,
  PhotoPublic,
} from "@/lib/types";
import { useSession } from "@/lib/useSession";
import ModeNotice from "@/components/ModeNotice";

const EDITABLE: ListingStatus[] = ["draft", "rejected", "verified"];
const SUBMITTABLE: ListingStatus[] = ["draft", "rejected"];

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

function lifecycleSteps(status: ListingStatus): Step[] {
  const stage = (index: number, current: number): Step["state"] =>
    index < current ? "done" : index === current ? "current" : "todo";
  const map: Record<ListingStatus, number> = {
    draft: 0,
    rejected: 0,
    pending: 1,
    verified: 2,
    suspended: 2,
    sold: 3,
    withdrawn: 3,
  };
  const current = map[status];
  const labels = [ar.stageDraft, ar.stageReview, ar.stageVerified, ar.stageEnded];
  return labels.map((label, index) => ({
    label,
    note:
      index === current
        ? status === "rejected"
          ? listingStatusLabels.rejected
          : status === "suspended"
            ? listingStatusLabels.suspended
            : status === "sold"
              ? listingStatusLabels.sold
              : status === "withdrawn"
                ? listingStatusLabels.withdrawn
                : undefined
        : undefined,
    state:
      status === "suspended" && index === 2
        ? "done"
        : status === "sold" || status === "withdrawn"
          ? index === 3
            ? "current"
            : "done"
          : stage(index, current),
  }));
}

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
  const [confirm, setConfirm] = useState<"submit" | "withdraw" | null>(null);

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
    try {
      await action();
      if (success) toast(success);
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
      setConfirm(null);
      await load();
    }, ar.submittedToast);
  }

  async function withdraw() {
    await runAction(async () => {
      await api(`/listings/${listingId}/withdraw`, { method: "POST" });
      setConfirm(null);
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
        <Link href="/seller/listings" className="back-link">
          <ArrowLeftIcon width={16} height={16} />
          {ar.myListings}
        </Link>
      </div>
    );
  }

  const editable = EDITABLE.includes(listing.status);
  const submittable = SUBMITTABLE.includes(listing.status);

  return (
    <div className="page stack">
      <ModeNotice required="seller" />
      <PageHeader
        title={ar.manageListing}
        subtitle={listing.area}
        back={
          <Link href="/seller/listings" className="back-link">
            <ArrowLeftIcon width={16} height={16} />
            {ar.myListings}
          </Link>
        }
        actions={
          <StatusBadge label={listingStatusLabels[listing.status]} tone={statusTone(listing.status)} />
        }
      />

      {actionError && <ErrorState message={actionError} />}
      {listing.status === "verified" && <div className="panel-note">{ar.materialEditNote}</div>}
      {listing.suspended_reason && (
        <div className="panel-note panel-note-danger">
          {ar.suspendedReasonLabel}:{" "}
          {suspendedReasonLabels[listing.suspended_reason] ?? listing.suspended_reason}
        </div>
      )}

      <section className="card stack-sm">
        <h2>{ar.listingLifecycle}</h2>
        <Stepper steps={lifecycleSteps(listing.status)} label={ar.listingLifecycle} />
        <NextStep who={ar.whoYou} title={nextHint(listing.status)} />
        {(submittable || listing.status === "verified") && (
          <div className="row">
            {submittable && (
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setConfirm("submit")}
                disabled={busy}
              >
                {ar.submitForReview}
              </button>
            )}
            {listing.status === "verified" && (
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => setConfirm("withdraw")}
                disabled={busy}
              >
                {ar.withdrawListing}
              </button>
            )}
          </div>
        )}
      </section>

      {editable ? (
        <form onSubmit={save}>
          <section className="card">
            <h2>{ar.publicFields}</h2>
            <div className="form-grid">
              <Field label={ar.areaLabel} htmlFor="edit-area" required>
                <input
                  id="edit-area"
                  required
                  minLength={2}
                  maxLength={120}
                  value={form.area}
                  onChange={update("area")}
                  disabled={busy}
                />
              </Field>
              <Field label={ar.priceLabel} htmlFor="edit-price" hint={ar.priceHint} required>
                <input
                  id="edit-price"
                  type="number"
                  required
                  min={1}
                  inputMode="numeric"
                  className="input-ltr"
                  value={form.price}
                  onChange={update("price")}
                  disabled={busy}
                />
              </Field>
              <Field label={ar.sizeLabel} htmlFor="edit-size" hint={ar.sizeHint} required>
                <input
                  id="edit-size"
                  type="number"
                  required
                  min={1}
                  inputMode="numeric"
                  className="input-ltr"
                  value={form.size_sqm}
                  onChange={update("size_sqm")}
                  disabled={busy}
                />
              </Field>
              <div className="full">
                <Field label={ar.summaryLabel} htmlFor="edit-summary" hint={ar.summaryHint} required>
                  <textarea
                    id="edit-summary"
                    required
                    minLength={10}
                    maxLength={2000}
                    value={form.summary}
                    onChange={update("summary")}
                    disabled={busy}
                  />
                </Field>
              </div>
            </div>
          </section>

          <section className="card" style={{ marginTop: "var(--s4)" }}>
            <h2>{ar.privateFields}</h2>
            <p className="muted small">{ar.privateStepNote}</p>
            <div className="form-grid">
              <Field label={ar.pharmacyName} htmlFor="edit-pharmacy" required>
                <input
                  id="edit-pharmacy"
                  required
                  maxLength={150}
                  value={form.pharmacy_name}
                  onChange={update("pharmacy_name")}
                  disabled={busy}
                />
              </Field>
              <Field label={ar.exactAddress} htmlFor="edit-address" required>
                <input
                  id="edit-address"
                  required
                  minLength={5}
                  maxLength={300}
                  value={form.exact_address}
                  onChange={update("exact_address")}
                  disabled={busy}
                />
              </Field>
              <Field label={ar.phone} htmlFor="edit-phone" required>
                <input
                  id="edit-phone"
                  required
                  minLength={5}
                  maxLength={30}
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  className="input-ltr"
                  value={form.phone}
                  onChange={update("phone")}
                  disabled={busy}
                />
              </Field>
              <Field label={ar.whatsapp} htmlFor="edit-whatsapp" optional>
                <input
                  id="edit-whatsapp"
                  maxLength={30}
                  type="tel"
                  inputMode="tel"
                  dir="ltr"
                  className="input-ltr"
                  value={form.whatsapp}
                  onChange={update("whatsapp")}
                  disabled={busy}
                />
              </Field>
            </div>
            <div className="form-actions">
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? ar.loading : ar.saveListing}
              </button>
            </div>
          </section>
        </form>
      ) : (
        <section className="card stack-sm">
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
          </dl>
          <p className="muted small" style={{ margin: 0 }}>
            {nextHint(listing.status)}
          </p>
        </section>
      )}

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
            {ar.noDocumentsHint}
          </p>
        ) : (
          <div className="stack-sm">
            {documents.map((doc) => (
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
                <div className="row-between">
                  <span className="muted small">{formatDate(doc.uploaded_at)}</span>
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
          <form onSubmit={uploadDocument} className="stack-sm" style={{ marginTop: "var(--s2)" }}>
            <h3>{ar.uploadDocument}</h3>
            <div className="form-grid">
              <Field label={ar.docTypeLabel} htmlFor="doc-type" required>
                <select
                  id="doc-type"
                  value={docType}
                  onChange={(e) => setDocType(e.target.value)}
                  disabled={busy}
                >
                  {Object.entries(docTypeLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </Field>
              <Field
                label={ar.chooseFile}
                htmlFor="doc-file"
                hint={docFile ? `${docFile.name} — ${(docFile.size / 1024).toFixed(1)} كيلوبايت` : ar.uploadDocHint}
                required
              >
                <input
                  id="doc-file"
                  type="file"
                  accept="application/pdf,image/jpeg,image/png"
                  onChange={(e) => setDocFile(e.target.files?.[0] ?? null)}
                  disabled={busy}
                />
              </Field>
            </div>
            <div>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {ar.uploadDocument}
              </button>
            </div>
          </form>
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
            {ar.noPhotosHint}
          </p>
        ) : (
          <div className="stack-sm">
            {photos.map((photo) => (
              <div className="card-nested stack-sm" key={photo.id}>
                <div className="row-between">
                  <span>{formatBytes(photo.size_bytes)}</span>
                  <StatusBadge
                    label={fileStatusLabels[photo.status]}
                    tone={photo.status === "approved" ? "verified" : photo.status === "rejected" ? "danger" : "warn"}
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
          <form onSubmit={uploadPhoto} className="stack-sm" style={{ marginTop: "var(--s2)" }}>
            <h3>{ar.uploadPhoto}</h3>
            <p className="field-hint" style={{ margin: 0 }}>
              {ar.photoSizeNote}
            </p>
            <Field
              label={ar.chooseFile}
              htmlFor="photo-file"
              hint={photoFile ? `${photoFile.name} — ${(photoFile.size / 1024).toFixed(1)} كيلوبايت` : ar.uploadPhotoHint}
              required
            >
              <input
                id="photo-file"
                type="file"
                accept="image/jpeg,image/png"
                onChange={(e) => setPhotoFile(e.target.files?.[0] ?? null)}
                disabled={busy}
              />
            </Field>
            <div>
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {ar.uploadPhoto}
              </button>
            </div>
          </form>
        )}
      </section>

      <ConfirmDialog
        open={confirm === "submit"}
        title={ar.submitConfirmTitle}
        message={ar.submitConfirmMsg}
        confirmLabel={ar.submitForReview}
        busy={busy}
        onConfirm={submitForReview}
        onCancel={() => setConfirm(null)}
      />
      <ConfirmDialog
        open={confirm === "withdraw"}
        title={ar.withdrawConfirm}
        message={ar.withdrawListingMsg}
        confirmLabel={ar.withdrawListing}
        danger
        busy={busy}
        onConfirm={withdraw}
        onCancel={() => setConfirm(null)}
      />
    </div>
  );
}
