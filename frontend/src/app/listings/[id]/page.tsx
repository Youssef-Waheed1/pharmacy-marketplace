"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeftIcon, CheckIcon, LockIcon, LogoMark } from "@/components/Icons";
import {
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  SkeletonBlock,
  StatusBadge,
} from "@/components/PageState";
import { API_BASE, api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { ar } from "@/lib/strings";
import type { InquiryBuyerView, ListingPublic, PhotoPublic } from "@/lib/types";
import { useSession } from "@/lib/useSession";

const NEXT_STEPS = [ar.inquiryNext1, ar.inquiryNext2, ar.inquiryNext3];

export default function ListingDetailPage() {
  const params = useParams<{ id: string }>();
  const listingId = Number(params.id);
  const router = useRouter();
  const session = useSession();
  const { loading: sessionLoading, user, buyerVerified, sellerVerified } = session;
  const [isOwn, setIsOwn] = useState(false);

  const [listing, setListing] = useState<ListingPublic | null>(null);
  const [photos, setPhotos] = useState<PhotoPublic[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [sending, setSending] = useState(false);
  const [inquiryError, setInquiryError] = useState<string | null>(null);
  const [messageError, setMessageError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const item = await api<ListingPublic>(`/listings/${listingId}`, { auth: false });
      setListing(item);
      try {
        const photoList = await api<PhotoPublic[]>(`/listings/${listingId}/photos`, { auth: false });
        setPhotos(photoList);
      } catch {
        setPhotos([]);
      }
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [listingId]);

  useEffect(() => {
    if (Number.isFinite(listingId)) void load();
  }, [listingId, load]);

  useEffect(() => {
    if (!user || !sellerVerified) {
      setIsOwn(false);
      return;
    }
    api<ListingPublic[]>("/listings/mine")
      .then((mine) => setIsOwn(mine.some((item) => item.id === listingId)))
      .catch(() => setIsOwn(false));
  }, [user, sellerVerified, listingId]);

  async function sendInquiry(event: React.FormEvent) {
    event.preventDefault();
    const trimmed = message.trim();
    if (trimmed.length < 5) {
      setMessageError(ar.inquiryMessageHint);
      return;
    }
    setMessageError(null);
    setSending(true);
    setInquiryError(null);
    try {
      const inquiry = await api<InquiryBuyerView>(`/listings/${listingId}/inquiries`, {
        method: "POST",
        body: { message: trimmed },
      });
      router.push(`/inquiries/${inquiry.id}`);
    } catch (err) {
      setInquiryError(errorMessage(err));
    } finally {
      setSending(false);
    }
  }

  if (loading) {
    return (
      <div className="page stack">
        <div className="skeleton" style={{ height: 48, maxWidth: 340 }} />
        <div className="skeleton" style={{ height: 220 }} />
        <div className="card">
          <SkeletonBlock lines={4} />
        </div>
      </div>
    );
  }
  if (error || !listing) {
    return (
      <div className="page stack">
        <ErrorState message={error ?? ar.notFoundText} onRetry={load} />
        <Link href="/listings" className="back-link">
          <ArrowLeftIcon width={16} height={16} />
          {ar.listings}
        </Link>
      </div>
    );
  }

  return (
    <div className="page stack">
      <PageHeader
        title={`صيدلية للبيع في ${listing.area}`}
        back={
          <Link href="/listings" className="back-link">
            <ArrowLeftIcon width={16} height={16} />
            {ar.listings}
          </Link>
        }
        actions={<StatusBadge label={ar.verifiedBadge} tone="verified" />}
      />

      <div className="detail-layout">
        <div className="stack">
          <section className="card stack-sm" aria-label={ar.listingTitle}>
            {photos.length > 0 ? (
              <div className="gallery">
                {photos.map((photo) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={photo.id}
                    src={`${API_BASE}/photos/${photo.id}/file`}
                    alt={`صورة الصيدلية في ${listing.area}`}
                  />
                ))}
              </div>
            ) : (
              <div className="cover-hero" aria-hidden="true">
                <LogoMark />
              </div>
            )}

            <div className="facts-bar" style={{ marginTop: "var(--s2)" }}>
              <div className="fact fact-price">
                <span>{ar.priceLabel}</span>
                <strong>
                  <span className="ltr">{listing.price.toLocaleString("en-US")}</span> جنيه
                </strong>
              </div>
              <div className="fact">
                <span>{ar.areaLabel}</span>
                <strong>{listing.area}</strong>
              </div>
              <div className="fact">
                <span>{ar.sizeLabel}</span>
                <strong>{listing.size_sqm} م²</strong>
              </div>
              <div className="fact">
                <span>{ar.publishedAt}</span>
                <strong>{formatDate(listing.created_at)}</strong>
              </div>
            </div>
          </section>

          <section className="card stack-sm">
            <h2>{ar.aboutListing}</h2>
            <p style={{ whiteSpace: "pre-wrap", margin: 0, fontSize: "1.02rem" }}>{listing.summary}</p>
          </section>
        </div>

        <aside className="detail-aside">
          <section className="card stack-sm">
            <h2 style={{ margin: 0 }}>{ar.sendInquiry}</h2>
            {sessionLoading ? (
              <LoadingState />
            ) : !user ? (
              <>
                <p className="muted small" style={{ margin: 0 }}>
                  {ar.loginToInquire}
                </p>
                <Link className="btn btn-primary btn-block" href={`/login?next=/listings/${listing.id}`}>
                  {ar.login}
                </Link>
              </>
            ) : user.is_blocked ? (
              <ErrorState message={ar.blockedAccount} />
            ) : isOwn ? (
              <p className="muted small" style={{ margin: 0 }}>
                {ar.inquireOwnListing}
              </p>
            ) : !buyerVerified ? (
              <>
                <p className="muted small" style={{ margin: 0 }}>
                  {ar.notVerifiedBuyer}
                </p>
                <Link className="btn btn-primary btn-block" href="/verification">
                  {ar.goVerify}
                </Link>
              </>
            ) : (
              <form onSubmit={sendInquiry} noValidate>
                {inquiryError && <ErrorState message={inquiryError} />}
                <Field
                  label={ar.inquiryMessage}
                  htmlFor="inquiry-message"
                  hint={ar.inquiryMessageHint}
                  error={messageError}
                  required
                >
                  <textarea
                    id="inquiry-message"
                    required
                    minLength={5}
                    maxLength={500}
                    value={message}
                    aria-invalid={messageError ? true : undefined}
                    aria-describedby={messageError ? "inquiry-message-error" : undefined}
                    onChange={(e) => {
                      setMessage(e.target.value);
                      if (messageError) setMessageError(null);
                    }}
                    disabled={sending}
                  />
                </Field>
                <button type="submit" className="btn btn-primary btn-block" disabled={sending}>
                  {sending ? ar.loading : ar.sendInquiry}
                </button>
              </form>
            )}
          </section>

          <div className="panel-note">
            <strong style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <LockIcon width={16} height={16} />
              {ar.contactLockedTitle}
            </strong>
            {ar.inquiryCardHint}
          </div>

          <section className="card">
            <h3>{ar.inquiryNextTitle}</h3>
            <ol className="checklist" style={{ counterReset: "none" }}>
              {NEXT_STEPS.map((step) => (
                <li className="check-item" key={step}>
                  <span
                    className="check-icon"
                    aria-hidden="true"
                    style={{ background: "var(--surface-2)", color: "var(--olive)" }}
                  >
                    <CheckIcon />
                  </span>
                  <span>{step}</span>
                </li>
              ))}
            </ol>
          </section>
        </aside>
      </div>
    </div>
  );
}
