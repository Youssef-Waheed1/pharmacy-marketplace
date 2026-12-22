"use client";

import Link from "next/link";
import { ErrorState, LoadingState } from "@/components/PageState";
import { ar } from "@/lib/strings";
import { useSession } from "@/lib/useSession";

export default function AdminHomePage() {
  const { loading, user, isAdmin } = useSession({ requireAuth: true, adminOnly: true });

  if (loading) {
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
  if (!isAdmin) {
    return (
      <div className="page">
        <ErrorState message={ar.forbiddenMessage} />
      </div>
    );
  }

  const links = [
    { href: "/admin/verifications", label: ar.adminVerifications },
    { href: "/admin/listings", label: ar.adminListings },
    { href: "/admin/users", label: ar.adminUsers },
    { href: "/admin/deals", label: ar.adminDeals },
    { href: "/admin/audit", label: ar.adminAudit },
  ];

  return (
    <div className="page stack">
      <h1>{ar.adminTitle}</h1>
      <div className="grid">
        {links.map((link) => (
          <Link className="card stack" key={link.href} href={link.href} style={{ textDecoration: "none" }}>
            <strong>{link.label}</strong>
            <span className="muted small">اضغط للفتح</span>
          </Link>
        ))}
      </div>
    </div>
  );
}
