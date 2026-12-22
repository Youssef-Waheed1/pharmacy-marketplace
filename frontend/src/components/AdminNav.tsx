"use client";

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

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav className="admin-tabs" aria-label={ar.adminTitle}>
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
    </nav>
  );
}
