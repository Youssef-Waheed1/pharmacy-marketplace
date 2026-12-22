"use client";

import Link from "next/link";
import AdminNav from "@/components/AdminNav";
import { ErrorState, LoadingState, PageHeader } from "@/components/PageState";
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

  const sections = [
    { href: "/admin/verifications", label: ar.adminVerifications, text: ar.adminVerificationsLead },
    { href: "/admin/listings", label: ar.adminListings, text: ar.adminListingsLead },
    { href: "/admin/users", label: ar.adminUsers, text: ar.adminUsersLead },
    { href: "/admin/deals", label: ar.adminDeals, text: ar.adminDealsLead },
    { href: "/admin/audit", label: ar.adminAudit, text: ar.adminAuditLead },
  ];

  return (
    <div className="page stack">
      <PageHeader title={ar.adminTitle} subtitle={ar.adminLead} />
      <AdminNav />
      <section className="card" aria-label={ar.adminTitle}>
        <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
          {sections.map((section, index) => (
            <li
              key={section.href}
              style={{
                borderTop: index === 0 ? "none" : "1px solid var(--border)",
                padding: "var(--s4) 0",
              }}
            >
              <div className="row-between">
                <div>
                  <h2 style={{ margin: 0, fontSize: "var(--fs-lg)" }}>
                    <Link href={section.href} style={{ textDecoration: "none" }}>
                      {section.label}
                    </Link>
                  </h2>
                  <p className="muted small" style={{ margin: 0 }}>
                    {section.text}
                  </p>
                </div>
                <Link className="btn btn-sm btn-outline" href={section.href}>
                  {ar.adminOpen}
                </Link>
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
