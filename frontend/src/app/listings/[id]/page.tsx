"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeftIcon, LockIcon, LogoMark } from "@/components/Icons";
import { ErrorState, Field, LoadingState, SkeletonBlock, StatusBadge } from "@/components/PageState";
import { API_BASE, api, errorMessage } from "@/lib/api";
import { formatDate, formatPrice } from "@/lib/format";
import { ar } from "@/lib/strings";
import type { InquiryBuyerView, ListingPublic, PhotoPublic } from "@/lib/types";
import { useSession } from "@/lib/useSession";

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
    setSending(true);
    setInquiryError(null);
    try {
      const inquiry = await api<InquiryBuyerView>(`/listings/${listingId}/inquiries`, {
        method: "POST",
        body: { message },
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
        <div className="skeleton" style={{ height: 220, borderRadius: 18 }} />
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
    <div className="page stack" style={{ gap: 18 }}>
      <Link href="/listings" className="back-link">
        <ArrowLeftIcon width={16} height={16} />
        {ar.back}
      </Link>

      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 style={{ margin: 0 }}>{ar.listingTitle}</h1>
        <StatusBadge label={ar.verifiedBadge} accent />
      </div>

      <div className="detail-layout">
        {/* Main column */}
        <div className="stack" style={{ gap: 18 }}>
          <section className="card stack">
            {photos.length > 0 ? (
              <div className="gallery">
                {photos.map((photo) => (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    key={photo.id}
                    src={`${API_BASE}/photos/${photo.id}/file`}
                    alt="صورة الصيدلية"
                  />
                ))}
              </div>
            ) : (
              <div className="cover-hero" aria-hidden="true">
                <LogoMark />
              </div>
            )}

            <div className="facts-bar">
              <div className="fact fact-price">
                <span>{ar.priceLabel}</span>
                <strong>{formatPrice(listing.price)}</strong>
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

          <section className="card stack">
            <span className="eyebrow">{ar.listingDescription}</span>
            <p style={{ whiteSpace: "pre-wrap", margin: 0, fontSize: "1.02rem" }}>
              {listing.summary}
            </p>
          </section>
        </div>

        {/* Side column */}
        <aside className="detail-aside">
          <section className="card stack">
            <h2 style={{ margin: 0, fontSize: "1.15rem" }}>{ar.sendInquiry}</h2>
            {sessionLoading ? (
              <LoadingState />
            ) : !user ? (
              <div className="stack" style={{ gap: 10 }}>
                <p className="muted small" style={{ margin: 0 }}>
                  {ar.loginToInquire}
                </p>
                <Link className="btn btn-primary btn-block" href={`/login?next=/listings/${listing.id}`}>
                  {ar.login}
                </Link>
              </div>
            ) : user.is_blocked ? (
              <ErrorState message={ar.blockedAccount} />
            ) : isOwn ? (
              <p className="muted small" style={{ margin: 0 }}>
                {ar.inquireOwnListing}
              </p>
            ) : !buyerVerified ? (
              <div className="stack" style={{ gap: 10 }}>
                <p className="muted small" style={{ margin: 0 }}>
                  {ar.notVerifiedBuyer}
                </p>
                <Link className="btn btn-primary btn-block" href="/verification">
                  {ar.goVerify}
                </Link>
              </div>
            ) : (
              <form onSubmit={sendInquiry}>
                {inquiryError && <ErrorState message={inquiryError} />}
                <Field label={ar.inquiryMessage} hint={ar.inquiryHint}>
                  <textarea
                    required
                    minLength={5}
                    maxLength={500}
                    value={message}
                    onChange={(e) => setMessage(e.target.value)}
                    disabled={sending}
                  />
                </Field>
                <button type="submit" className="btn btn-primary btn-block" disabled={sending}>
                  {sending ? ar.loading : ar.sendInquiry}
                </button>
              </form>
            )}
          </section>

          <div className="panel-note small">
            <strong style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
              <LockIcon width={16} height={16} />
              {ar.pharmacyName} — {ar.exactAddress}
            </strong>
            {ar.inquiryCardHint}
          </div>
        </aside>
      </div>
    </div>
  );
}
