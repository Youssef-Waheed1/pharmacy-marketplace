"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ar } from "@/lib/strings";

const TABS = [
  { href: "/admin", label: ar.adminOverview, exact: true },
  { href: "/admin/verifications", label: ar.adminVerifications },
  { href: "/admin/listings", label: ar.adminListings },
  { href: "/admin/users", label: ar.adminUsers },
  { href: "/admin/deals", label: ar.adminDeals },
  { href: "/admin/audit", label: ar.adminAudit },
];

interface Indicator {
  x: number;
  y: number;
  width: number;
}

export default function AdminNav() {
  const pathname = usePathname();
  const navRef = useRef<HTMLElement>(null);
  const [indicator, setIndicator] = useState<Indicator | null>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    setReady(true);
    const measure = () => {
      const active = nav.querySelector<HTMLElement>(".admin-tab.active");
      if (!active) {
        setIndicator(null);
        return;
      }
      const navRect = nav.getBoundingClientRect();
      const rect = active.getBoundingClientRect();
      // Physical rect values, so this is correct in RTL and in LTR.
      setIndicator({
        x: rect.left - navRect.left,
        y: rect.bottom - navRect.top - 3,
        width: rect.width,
      });
    };
    measure();
    let observer: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observer = new ResizeObserver(measure);
      observer.observe(nav);
    }
    window.addEventListener("resize", measure);
    // Fonts can change tab widths after the first measure.
    document.fonts?.ready.then(measure).catch(() => {});
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
    };
  }, [pathname]);

  return (
    <nav
      className={`admin-tabs${ready ? " has-indicator" : ""}`}
      ref={navRef}
      aria-label={ar.adminTitle}
    >
      {TABS.map((tab) => {
        const active = tab.exact
          ? pathname === tab.href
          : pathname === tab.href || pathname.startsWith(`${tab.href}/`);
        return (
          <Link
            key={tab.href}
            href={tab.href}
            className={`admin-tab${active ? " active" : ""}`}
            aria-current={active ? "page" : undefined}
          >
            {tab.label}
          </Link>
        );
      })}
      <span
        className="admin-tab-indicator"
        aria-hidden="true"
        style={
          indicator
            ? {
                transform: `translate(${indicator.x}px, ${indicator.y}px)`,
                width: indicator.width,
                opacity: 1,
              }
            : undefined
        }
      />
    </nav>
  );
}
