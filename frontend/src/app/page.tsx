"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertIcon,
  CheckIcon,
  ClockIcon,
  FileCheckIcon,
  LockIcon,
  ShieldCheck,
} from "@/components/Icons";
import ListingCard from "@/components/ListingCard";
import { EmptyState, ErrorState, SkeletonCards } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { ar } from "@/lib/strings";
import type { ListingListResponse } from "@/lib/types";

const STEPS = [
  { title: ar.how1Title, text: ar.homeHow1 },
  { title: ar.how2Title, text: ar.homeHow2 },
  { title: ar.how3Title, text: ar.homeHow3 },
  { title: ar.how4Title, text: ar.homeHow4 },
];

const VERIFY_MEANS = [ar.verifyMeans1, ar.verifyMeans2, ar.verifyMeans3, ar.verifyMeans4];
const VERIFY_NOT = [ar.verifyNot1, ar.verifyNot2, ar.verifyNot3];

const PRIVACY_POINTS = [
  { title: ar.privacy1Title, text: ar.privacy1Text },
  { title: ar.privacy2Title, text: ar.privacy2Text },
  { title: ar.privacy3Title, text: ar.privacy3Text },
];

const FAQ = [
  { q: ar.faq1q, a: ar.faq1a },
  { q: ar.faq2q, a: ar.faq2a },
  { q: ar.faq3q, a: ar.faq3a },
  { q: ar.faq4q, a: ar.faq4a },
  { q: ar.faq5q, a: ar.faq5a },
  { q: ar.faq6q, a: ar.faq6a },
];

export default function HomePage() {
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

  // The hero sequence plays once per tab. After it finishes, mark it as done so
  // coming back to this page from another route does not replay it.
  useEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute("data-hero-seq") === "done") return;
    try {
      sessionStorage.setItem("pm_hero_seq", "1");
    } catch {
      // Storage can be unavailable; the sequence still plays on this visit.
    }
    window.setTimeout(() => root.setAttribute("data-hero-seq", "done"), 1500);
  }, []);

  return (
    <>
      {/* Hero: what it is, who it is for, two actions, and the hidden contact visual */}
      <section className="hero surface-dark" aria-labelledby="hero-title">
        <div className="hero-inner">
          <div>
            <p className="hero-eyebrow">{ar.heroPill}</p>
            <h1 id="hero-title">{ar.homeTitle}</h1>
            <p className="hero-lead">{ar.heroLead}</p>
            <div className="hero-actions">
              <Link className="btn btn-cyan" href="/listings">
                {ar.homeBrowse}
              </Link>
              <Link className="btn btn-on-dark" href="/register">
                {ar.heroListCta}
              </Link>
            </div>
            <ul className="hero-facts">
              <li>
                <ShieldCheck />
                {ar.heroVerifiedOnly}
              </li>
              <li>
                <LockIcon />
                {ar.heroDataHidden}
              </li>
              <li>
                <FileCheckIcon />
                {ar.heroManualReview}
              </li>
            </ul>
          </div>

          <aside className="contact-card" aria-label={ar.heroVisualTitle}>
            <div className="contact-card-head">
              <div>
                <strong>{ar.heroVisualTitle}</strong>
                <div className="small muted">{ar.heroVisualSubtitle}</div>
              </div>
              <span className="seq-badge-wrap">
                <span className="badge badge-warn seq-badge-wait">{ar.heroVisualWaiting}</span>
                <span className="badge badge-verified seq-badge-ok">{ar.mockVerified}</span>
              </span>
            </div>
            <dl className="contact-rows">
              <div className="contact-row">
                <dt>{ar.areaLabel}</dt>
                <dd style={{ margin: 0, fontWeight: 600 }}>مدينة نصر</dd>
              </div>
              <div className="contact-row">
                <dt>{ar.heroVisualPriceLabel}</dt>
                <dd style={{ margin: 0, fontWeight: 600 }}>
                  <span className="ltr">2,500,000</span> جنيه
                </dd>
              </div>
              <div className="contact-row">
                <dt>{ar.heroVisualSizeLabel}</dt>
                <dd style={{ margin: 0, fontWeight: 600 }}>120 م²</dd>
              </div>
              <div className="contact-row">
                <dt>{ar.pharmacyName}</dt>
                <dd className="contact-value">
                  <span className="contact-masked seq-masked" aria-hidden="true">
                    <LockIcon />
                    {ar.heroVisualHidden}
                  </span>
                  <span className="seq-value">صيدلية مثال</span>
                </dd>
              </div>
              <div className="contact-row">
                <dt>{ar.exactAddress}</dt>
                <dd className="contact-value">
                  <span className="contact-masked seq-masked" aria-hidden="true">
                    <LockIcon />
                    {ar.heroVisualHidden}
                  </span>
                  <span className="seq-value">12 شارع مثال، مدينة نصر</span>
                </dd>
              </div>
              <div className="contact-row">
                <dt>{ar.phone}</dt>
                <dd className="contact-value">
                  <span className="contact-masked seq-masked" aria-hidden="true">
                    <LockIcon />
                    {ar.heroVisualHidden}
                  </span>
                  <span className="seq-value ltr">01000000000</span>
                </dd>
              </div>
            </dl>
            <div className="contact-steps">
              <strong>{ar.heroVisualConditionsTitle}</strong>
              <ul className="checklist seq-conditions">
                <li className="check-item check-ok">
                  <span className="check-icon" aria-hidden="true">
                    <CheckIcon />
                  </span>
                  <span>المشتري موثق كصيدلي</span>
                </li>
                <li className="check-item check-missing seq-cond">
                  <span className="check-icon" aria-hidden="true">
                    <AlertIcon />
                    <CheckIcon />
                  </span>
                  <span>البائع وافق على طلب الاهتمام</span>
                </li>
                <li className="check-item check-missing seq-cond">
                  <span className="check-icon" aria-hidden="true">
                    <AlertIcon />
                    <CheckIcon />
                  </span>
                  <span>المشتري قبل اتفاقية العمولة</span>
                </li>
                <li className="check-item check-missing seq-cond">
                  <span className="check-icon" aria-hidden="true">
                    <AlertIcon />
                    <CheckIcon />
                  </span>
                  <span>توجد صفقة نشطة</span>
                </li>
              </ul>
            </div>
          </aside>
        </div>
      </section>

      {/* How it works: real sequence */}
      <section className="section" aria-labelledby="how-title">
        <div className="section-head">
          <div>
            <span className="eyebrow">{ar.homeHowTitle}</span>
            <h2 id="how-title">{ar.howTitle}</h2>
          </div>
          <p>{ar.howSubtitle}</p>
        </div>
        <ol className="how-list">
          {STEPS.map((step, index) => (
            <li className="how-item" key={step.title}>
              <span className="how-num" aria-hidden="true">
                {index + 1}
              </span>
              <h3>{step.title}</h3>
              <p>{step.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* What verified means and does not mean */}
      <section className="section" aria-labelledby="verify-title">
        <div className="section-head">
          <div>
            <h2 id="verify-title">{ar.verifyTitle}</h2>
          </div>
          <p>{ar.verifySubtitle}</p>
        </div>
        <div className="verify-panel">
          <div className="verify-col">
            <h3>
              <ShieldCheck />
              {ar.verifyMeansTitle}
            </h3>
            <ul>
              {VERIFY_MEANS.map((line) => (
                <li key={line}>
                  <CheckIcon />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
          <div className="verify-col">
            <h3>
              <AlertIcon />
              {ar.verifyNotTitle}
            </h3>
            <ul>
              {VERIFY_NOT.map((line) => (
                <li key={line}>
                  <AlertIcon />
                  <span>{line}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Privacy for sellers */}
      <section className="section" aria-labelledby="privacy-title">
        <div className="grid-2">
          <div className="stack-sm">
            <h2 id="privacy-title">{ar.privacyTitle}</h2>
            <p className="lead" style={{ margin: 0 }}>
              {ar.privacyLead}
            </p>
            <ul className="checklist" style={{ marginTop: "var(--s3)" }}>
              {PRIVACY_POINTS.map((point) => (
                <li className="check-item check-ok" key={point.title}>
                  <span className="check-icon" aria-hidden="true">
                    <LockIcon />
                  </span>
                  <span>
                    <strong style={{ display: "block", color: "var(--olive)" }}>{point.title}</strong>
                    <span className="muted small">{point.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="card stack-sm">
            <h3>{ar.ctaSeller}</h3>
            <p className="muted small" style={{ margin: 0 }}>
              {ar.registerAsideText}
            </p>
            <ol className="checklist" style={{ counterReset: "none" }}>
              <li className="check-item">
                <span className="check-icon" aria-hidden="true" style={{ background: "var(--surface-2)" }}>
                  <ClockIcon />
                </span>
                <span>{ar.homeHow1}</span>
              </li>
              <li className="check-item">
                <span className="check-icon" aria-hidden="true" style={{ background: "var(--surface-2)" }}>
                  <ClockIcon />
                </span>
                <span>{ar.verifyMeans3}</span>
              </li>
              <li className="check-item">
                <span className="check-icon" aria-hidden="true" style={{ background: "var(--surface-2)" }}>
                  <LockIcon />
                </span>
                <span>{ar.heroDataHidden}</span>
              </li>
            </ol>
            <div>
              <Link className="btn btn-primary" href="/register">
                {ar.register}
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Latest verified listings */}
      <section className="section" aria-labelledby="latest-title">
        <div className="section-head">
          <div>
            <h2 id="latest-title">{ar.latestTitle}</h2>
            <p>{ar.latestSubtitle}</p>
          </div>
          <Link className="btn btn-outline btn-sm" href="/listings">
            {ar.latestAll}
          </Link>
        </div>

        {loading && <SkeletonCards count={3} />}
        {!loading && error && <ErrorState message={error} onRetry={load} />}
        {!loading && !error && featured && featured.items.length === 0 && (
          <EmptyState text={ar.featuredEmpty} title={ar.noListingsTitle} />
        )}
        {!loading && !error && featured && featured.items.length > 0 && (
          <div className="grid">
            {featured.items.map((listing) => (
              <ListingCard key={listing.id} listing={listing} />
            ))}
          </div>
        )}
      </section>

      {/* FAQ */}
      <section className="section" aria-labelledby="faq-title">
        <div className="section-head">
          <div>
            <h2 id="faq-title">{ar.faqTitle}</h2>
          </div>
        </div>
        <div className="faq" style={{ maxWidth: 900 }}>
          {FAQ.map((item) => (
            <details key={item.q}>
              <summary>{item.q}</summary>
              <p>{item.a}</p>
            </details>
          ))}
        </div>
      </section>

      {/* Final action */}
      <section className="section">
        <div className="cta-band">
          <div>
            <h2>{ar.ctaTitle}</h2>
            <p>{ar.ctaSubtitle}</p>
          </div>
          <div className="row">
            <Link className="btn btn-cyan" href="/register">
              {ar.ctaSeller}
            </Link>
            <Link className="btn btn-on-dark" href="/listings">
              {ar.ctaBrowse}
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
