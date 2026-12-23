"use client";

import { useCallback, useEffect, useRef, useState } from "react";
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
import { useSession } from "@/lib/useSession";
import type { ListingListResponse } from "@/lib/types";
import dynamic from "next/dynamic";

const CondensationHero = dynamic(
  () => import("@/effects/condensation/CondensationBackground").then((m) => m.CondensationBackground),
  { ssr: false },
);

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

const HERO_STEPS = [
  "المشتري موثق كصيدلي",
  "المشتري قبل اتفاقية العمولة",
  "البائع وافق على طلب الاهتمام",
  "توجد صفقة نشطة",
];

const HERO_SEQ_MS = 4300;

// FAQ: native <details> works without JavaScript; with JavaScript the same
// elements get a smooth open/close through a CSS grid-row transition.
function FaqList() {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;
    root.classList.add("js");
    const timers = new Map<HTMLDetailsElement, number>();
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

    const onClick = (event: Event) => {
      const target = event.target as HTMLElement | null;
      const summary = target?.closest("summary");
      if (!summary || !root.contains(summary)) return;
      const details = summary.parentElement;
      if (!details || details.tagName !== "DETAILS") return;
      const item = details as HTMLDetailsElement;
      event.preventDefault();
      const pending = timers.get(item);
      if (pending) {
        window.clearTimeout(pending);
        timers.delete(item);
      }
      if (item.classList.contains("is-open")) {
        item.classList.remove("is-open");
        const close = () => {
          item.open = false;
          timers.delete(item);
        };
        if (reduce) close();
        else timers.set(item, window.setTimeout(close, 300));
      } else {
        item.open = true;
        requestAnimationFrame(() => {
          requestAnimationFrame(() => item.classList.add("is-open"));
        });
      }
    };

    root.addEventListener("click", onClick);
    return () => {
      root.removeEventListener("click", onClick);
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, []);

  return (
    <div className="faq" ref={rootRef} style={{ maxWidth: 900 }}>
      {FAQ.map((item) => (
        <details className="faq-item" key={item.q}>
          <summary>{item.q}</summary>
          <div className="faq-body">
            <div className="faq-body-inner">
              <p>{item.a}</p>
            </div>
          </div>
        </details>
      ))}
    </div>
  );
}

export default function HomePage() {
  const session = useSession();
  const { user, buyerVerified, sellerVerified, mode } = session;
  const buyerMode = !user || mode === "buyer";
  const sellerMode = !!user && mode === "seller";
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

  const [heroRun, setHeroRun] = useState(0);
  const heroTimer = useRef<number | null>(null);

  // The hero card sequence plays once per tab. After it finishes, mark it as done
  // so coming back to this page from another route does not replay it.
  useEffect(() => {
    const root = document.documentElement;
    if (root.getAttribute("data-hero-seq") === "done") return;
    try {
      sessionStorage.setItem("pm_hero_seq", "1");
    } catch {
      // Storage can be unavailable; the sequence still plays on this visit.
    }
    heroTimer.current = window.setTimeout(
      () => root.setAttribute("data-hero-seq", "done"),
      HERO_SEQ_MS,
    );
  }, []);

  function replayHero() {
    const root = document.documentElement;
    if (heroTimer.current) window.clearTimeout(heroTimer.current);
    root.removeAttribute("data-hero-seq");
    setHeroRun((value) => value + 1);
    heroTimer.current = window.setTimeout(
      () => root.setAttribute("data-hero-seq", "done"),
      HERO_SEQ_MS,
    );
  }

  // "What verified means": items appear one by one the first time the panel is seen.
  // The hidden state lives under the "js" class, so without JavaScript all items show.
  const verifyRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const panel = verifyRef.current;
    if (!panel) return;
    panel.classList.add("js");
    if (typeof IntersectionObserver === "undefined") {
      panel.classList.add("is-in");
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          panel.classList.add("is-in");
          observer.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    observer.observe(panel);
    return () => observer.disconnect();
  }, []);

  // "How it works": the top line fills with scroll progress and steps light in order.
  const howRef = useRef<HTMLDivElement>(null);
  const howListRef = useRef<HTMLOListElement>(null);

  useEffect(() => {
    const list = howListRef.current;
    const wrap = howRef.current;
    if (!list || !wrap) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = wrap.getBoundingClientRect();
      const vh = window.innerHeight || 1;
      const progress = Math.min(
        1,
        Math.max(0, (vh * 0.85 - rect.top) / (rect.height + vh * 0.3)),
      );
      wrap.style.setProperty("--how-p", progress.toFixed(3));
      const lit = [0.06, 0.3, 0.55, 0.8].filter((at) => progress >= at).length;
      list.setAttribute("data-lit", String(lit));
    };
    const onScroll = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <div className="landing">
      {/* Hero: what it is, who it is for, two actions, and the hidden contact visual */}
      <section className="hero surface-dark" aria-labelledby="hero-title" style={{ position: "relative", overflow: "hidden" }}>
        <div aria-hidden="true" style={{ position: "absolute", inset: 0, zIndex: 0, pointerEvents: "none", opacity: 0.5 }}>
          <CondensationHero opacity={0.35} dropAmount={0.5} speed={0.6} />
        </div>
        <div className="hero-inner" style={{ position: "relative", zIndex: 1 }}>
          <div>
            <p className="hero-eyebrow">{ar.heroPill}</p>
            <h1 id="hero-title">{ar.homeTitle}</h1>
            <p className="hero-lead">{ar.heroLead}</p>
            <div className="hero-actions">
              {(buyerMode || !user) && (
                <Link className="btn btn-cyan" href="/listings">
                  {ar.homeBrowse}
                </Link>
              )}
              {(sellerMode || !user) && (
                <Link className="btn btn-on-dark" href={user ? "/seller/listings/new" : "/register"}>
                  {ar.heroListCta}
                </Link>
              )}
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

          <aside className="contact-card" key={heroRun} aria-label={ar.heroVisualTitle}>
            <div className="contact-card-head">
              <div>
                <strong>{ar.heroVisualTitle}</strong>
                <div className="small muted">{ar.heroVisualSubtitle}</div>
              </div>
              <span className="seq-badge-wrap">
                <span className="badge badge-warn seq-badge-wait">{ar.heroVisualWaiting}</span>
                <span className="badge badge-verified seq-badge-ok">
                  <CheckIcon className="badge-check" />
                  {ar.mockVerified}
                </span>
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
              <div className="hc-steps-head">
                <strong>{ar.heroVisualConditionsTitle}</strong>
                <button type="button" className="btn btn-ghost btn-sm hc-replay" onClick={replayHero}>
                  إعادة العرض
                </button>
              </div>
              <ul className="hc-steps">
                {HERO_STEPS.map((label) => (
                  <li className="hc-step" key={label}>
                    <span className="hc-check" aria-hidden="true">
                      <AlertIcon />
                      <span className="hc-check-ok">
                        <CheckIcon className="badge-check" />
                      </span>
                    </span>
                    <span className="hc-step-label">{label}</span>
                  </li>
                ))}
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
        <div className="how-wrap" ref={howRef}>
          <span className="how-line" aria-hidden="true">
            <span className="how-line-fill" />
          </span>
          <ol className="how-list" ref={howListRef}>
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
        </div>
      </section>

      {/* What verified means and does not mean */}
      <section className="section" aria-labelledby="verify-title">
        <div className="section-head">
          <div>
            <h2 id="verify-title">{ar.verifyTitle}</h2>
          </div>
          <p>{ar.verifySubtitle}</p>
        </div>
        <div className="verify-panel" ref={verifyRef}>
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
              <ListingCard key={listing.id} listing={listing} animateBadge />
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
        <FaqList />
      </section>

      {/* Final action */}
      <section className="section">
        <div className="cta-band">
          <div>
            <h2>{ar.ctaTitle}</h2>
            <p>{ar.ctaSubtitle}</p>
          </div>
          <div className="row">
            {(sellerMode || !user) && (
              <Link className="btn btn-cyan" href={user ? "/seller/listings/new" : "/register"}>
                {ar.ctaSeller}
              </Link>
            )}
            {(buyerMode || !user) && (
              <Link className="btn btn-on-dark" href="/listings">
                {ar.ctaBrowse}
              </Link>
            )}
          </div>
        </div>
      </section>
    </div>
  );
}
