"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  CheckIcon,
  HandshakeIcon,
  LockIcon,
  LogoMark,
  SearchIcon,
  ShieldCheck,
  FileCheckIcon,
} from "@/components/Icons";
import ListingCard from "@/components/ListingCard";
import { EmptyState, SkeletonCards } from "@/components/PageState";
import Reveal from "@/components/Reveal";
import { api, errorMessage } from "@/lib/api";
import { ar } from "@/lib/strings";
import type { ListingListResponse } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [featured, setFeatured] = useState<ListingListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await api<ListingListResponse>("/listings?page=1&size=6", { auth: false });
      setFeatured(result);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  function search(event: React.FormEvent) {
    event.preventDefault();
    const value = query.trim();
    router.push(value ? `/listings?area=${encodeURIComponent(value)}` : "/listings");
  }

  return (
    <>
      {/* ---------- Hero ---------- */}
      <div className="hero-wrap">
        <section className="hero">
          <span className="hero-blob hero-blob-1" aria-hidden="true" />
          <span className="hero-blob hero-blob-2" aria-hidden="true" />
          <div className="hero-grid">
            <div>
              <span className="hero-pill anim-up">
                <span className="pulse-dot" aria-hidden="true" />
                {ar.heroPill}
              </span>
              <h1 className="anim-up d1">
                {ar.heroTitleA} <span className="hl">{ar.heroTitleHl}</span> {ar.heroTitleB}
              </h1>
              <p className="hero-sub anim-up d2">{ar.homeSubtitle}</p>

              <form className="hero-search anim-up d3" onSubmit={search} role="search">
                <label htmlFor="hero-search" className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0 0 0 0)" }}>
                  {ar.heroSearchLabel}
                </label>
                <input
                  id="hero-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder={ar.heroSearchPlaceholder}
                />
                <button type="submit" className="btn btn-cyan">
                  <SearchIcon width={18} height={18} />
                  {ar.search}
                </button>
              </form>

              <div className="hero-actions anim-up d4">
                <Link className="btn btn-cyan" href="/listings">
                  {ar.homeBrowse}
                </Link>
                <Link className="btn btn-on-dark" href="/register">
                  {ar.register}
                </Link>
              </div>

              <ul className="hero-points anim-up d5">
                <li>
                  <ShieldCheck />
                  {ar.heroPoint1}
                </li>
                <li>
                  <LockIcon />
                  {ar.heroPoint2}
                </li>
                <li>
                  <HandshakeIcon />
                  {ar.heroPoint3}
                </li>
              </ul>
            </div>

            <div className="hero-visual anim-up d3" aria-hidden="true">
              <span className="float-chip float-chip-1">
                <FileCheckIcon />
                {ar.mockFloat1}
              </span>
              <div className="mock-card">
                <div className="mock-cover">
                  <LogoMark />
                  <span className="badge badge-accent">{ar.mockVerified}</span>
                </div>
                <div className="mock-row">
                  <span className="mock-title">{ar.areaLabel}: مدينة نصر</span>
                </div>
                <div className="mock-row">
                  <span className="mock-price">2,500,000 جنيه</span>
                  <span className="chip">120 م²</span>
                </div>
                <div className="mock-line" style={{ width: "92%" }} />
                <div className="mock-line" style={{ width: "74%" }} />
                <div className="mock-lock">
                  <LockIcon />
                  {ar.mockLock}
                </div>
              </div>
              <span className="float-chip float-chip-2">
                <ShieldCheck />
                {ar.mockFloat2}
              </span>
            </div>
          </div>
        </section>
      </div>

      <div className="page" style={{ paddingTop: 0 }}>
        {/* ---------- Trust strip ---------- */}
        <div className="trust-strip">
          <Reveal>
            <div className="trust-item">
              <span className="trust-icon">
                <ShieldCheck />
              </span>
              <div>
                <strong>{ar.trustTitle1}</strong>
                <span>{ar.trustText1}</span>
              </div>
            </div>
          </Reveal>
          <Reveal delay={90}>
            <div className="trust-item">
              <span className="trust-icon">
                <LockIcon />
              </span>
              <div>
                <strong>{ar.trustTitle2}</strong>
                <span>{ar.trustText2}</span>
              </div>
            </div>
          </Reveal>
          <Reveal delay={180}>
            <div className="trust-item">
              <span className="trust-icon">
                <FileCheckIcon />
              </span>
              <div>
                <strong>{ar.trustTitle3}</strong>
                <span>{ar.trustText3}</span>
              </div>
            </div>
          </Reveal>
        </div>

        {/* ---------- How it works ---------- */}
        <section className="section" id="how">
          <Reveal>
            <div className="section-head">
              <div>
                <span className="eyebrow">{ar.homeHowTitle}</span>
                <h2>{ar.stepsTitle}</h2>
              </div>
              <p className="lead">{ar.stepsSubtitle}</p>
            </div>
          </Reveal>
          <div className="steps">
            <Reveal>
              <div className="step-card">
                <div className="step-num" aria-hidden="true" />
                <h3>{ar.sellerProofTitle}</h3>
                <p>{ar.homeHow1}</p>
              </div>
            </Reveal>
            <Reveal delay={80}>
              <div className="step-card">
                <div className="step-num" aria-hidden="true" />
                <h3>{ar.sendInquiry}</h3>
                <p>{ar.homeHow2}</p>
              </div>
            </Reveal>
            <Reveal delay={160}>
              <div className="step-card">
                <div className="step-num" aria-hidden="true" />
                <h3>{ar.approve}</h3>
                <p>{ar.homeHow3}</p>
              </div>
            </Reveal>
            <Reveal delay={240}>
              <div className="step-card">
                <div className="step-num" aria-hidden="true" />
                <h3>{ar.revealTitle}</h3>
                <p>{ar.homeHow4}</p>
              </div>
            </Reveal>
          </div>
        </section>

        {/* ---------- Featured listings ---------- */}
        <section className="section">
          <Reveal>
            <div className="section-head">
              <div>
                <span className="eyebrow">{ar.listingsTitle}</span>
                <h2>{ar.featuredTitle}</h2>
                <p className="lead">{ar.featuredSubtitle}</p>
              </div>
              <Link className="btn btn-sm" href="/listings">
                {ar.featuredAll}
              </Link>
            </div>
          </Reveal>

          {loading && <SkeletonCards count={3} />}
          {!loading && error && <EmptyState title={ar.featuredError} text={error} icon="⚠" />}
          {!loading && !error && featured && featured.items.length === 0 && (
            <EmptyState text={ar.featuredEmpty} title={ar.listingsTitle} icon="🏪" />
          )}
          {!loading && !error && featured && featured.items.length > 0 && (
            <div className="grid">
              {featured.items.map((listing, index) => (
                <Reveal key={listing.id} delay={index * 70}>
                  <ListingCard listing={listing} />
                </Reveal>
              ))}
            </div>
          )}
        </section>

        {/* ---------- Protection ---------- */}
        <section className="section">
          <Reveal>
            <div className="protect">
              <div>
                <span className="eyebrow" style={{ color: "var(--cyan)" }}>
                  {ar.homeTrustTitle}
                </span>
                <h2>{ar.protectTitle}</h2>
                <p>{ar.protectSubtitle}</p>
                <ul className="protect-list">
                  <li>
                    <span className="tick">
                      <CheckIcon />
                    </span>
                    <div>
                      <strong>{ar.protectPoint1Title}</strong>
                      <span>{ar.protectPoint1Text}</span>
                    </div>
                  </li>
                  <li>
                    <span className="tick">
                      <CheckIcon />
                    </span>
                    <div>
                      <strong>{ar.protectPoint2Title}</strong>
                      <span>{ar.protectPoint2Text}</span>
                    </div>
                  </li>
                  <li>
                    <span className="tick">
                      <CheckIcon />
                    </span>
                    <div>
                      <strong>{ar.protectPoint3Title}</strong>
                      <span>{ar.protectPoint3Text}</span>
                    </div>
                  </li>
                </ul>
              </div>
              <div className="protect-visual" aria-hidden="true">
                <span className="protect-badge protect-badge-1">{ar.protectBadge1}</span>
                <div className="lock-ring">
                  <LockIcon />
                </div>
                <span className="protect-badge protect-badge-2">{ar.protectBadge2}</span>
              </div>
            </div>
          </Reveal>
        </section>

        {/* ---------- Final CTA ---------- */}
        <section className="section">
          <Reveal>
            <div className="cta-band">
              <h2>{ar.ctaTitle}</h2>
              <p>{ar.ctaSubtitle}</p>
              <div className="row">
                <Link className="btn btn-cyan" href="/register">
                  {ar.register}
                </Link>
                <Link className="btn btn-on-dark" href="/listings">
                  {ar.browseListingsCta}
                </Link>
              </div>
            </div>
          </Reveal>
        </section>
      </div>
    </>
  );
}
