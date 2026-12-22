"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ErrorState, Field, LoadingState, StatusBadge } from "@/components/PageState";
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
      <div className="page">
        <LoadingState />
      </div>
    );
  }
  if (error || !listing) {
    return (
      <div className="page stack">
        <ErrorState message={error ?? ar.notFoundText} onRetry={load} />
        <Link href="/listings">{ar.listings}</Link>
      </div>
    );
  }

  return (
    <div className="page stack">
      <Link href="/listings" className="small">
        {ar.back}
      </Link>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1>{ar.listingTitle}</h1>
        <StatusBadge label={ar.verifiedBadge} accent />
      </div>

      <section className="card stack">
        <dl className="kv">
          <dt>{ar.areaLabel}</dt>
          <dd>{listing.area}</dd>
          <dt>{ar.priceLabel}</dt>
          <dd>{formatPrice(listing.price)}</dd>
          <dt>{ar.sizeLabel}</dt>
          <dd>{listing.size_sqm} م²</dd>
          <dt>{ar.listingTypeLabel}</dt>
          <dd>{ar.listingTypeSale}</dd>
          <dt>تاريخ النشر</dt>
          <dd>{formatDate(listing.created_at)}</dd>
        </dl>
        <hr className="divider" />
        <h2>وصف الإعلان</h2>
        <p style={{ whiteSpace: "pre-wrap" }}>{listing.summary}</p>
      </section>

      <section className="card stack">
        <h2>{ar.photos}</h2>
        {photos.length === 0 ? (
          <p className="muted">{ar.noPhotos}</p>
        ) : (
          <div className="grid">
            {photos.map((photo) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={photo.id}
                className="thumb"
                src={`${API_BASE}/photos/${photo.id}/file`}
                alt="صورة الصيدلية"
              />
            ))}
          </div>
        )}
      </section>

      <section className="card stack">
        <h2>{ar.sendInquiry}</h2>
        {sessionLoading ? (
          <LoadingState />
        ) : !user ? (
          <div className="stack">
            <p className="muted">{ar.loginToInquire}</p>
            <Link className="btn btn-primary" href={`/login?next=/listings/${listing.id}`}>
              {ar.login}
            </Link>
          </div>
        ) : user.is_blocked ? (
          <ErrorState message={ar.blockedAccount} />
        ) : isOwn ? (
          <p className="muted">{ar.inquireOwnListing}</p>
        ) : !buyerVerified ? (
          <div className="stack">
            <p className="muted">{ar.notVerifiedBuyer}</p>
            <Link className="btn btn-primary" href="/verification">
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
            <button type="submit" className="btn btn-primary" disabled={sending}>
              {sending ? ar.loading : ar.sendInquiry}
            </button>
          </form>
        )}
      </section>
    </div>
  );
}
