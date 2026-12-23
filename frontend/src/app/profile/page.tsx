"use client";

import Link from "next/link";
import { ErrorState, LoadingState, PageHeader, StatusBadge } from "@/components/PageState";
import { formatDate } from "@/lib/format";
import { verificationKindLabels, verificationStatusLabels } from "@/lib/labels";
import { ar } from "@/lib/strings";
import { useSession } from "@/lib/useSession";

export default function ProfilePage() {
  const session = useSession({ requireAuth: true });
  const { loading, user, verifications, accountType, setAccountType } = session;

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

  return (
    <div className="page stack">
      <PageHeader
        title={ar.profileTitle}
        subtitle={ar.profileLead}
        actions={
          <Link className="btn btn-primary" href="/verification">
            {ar.verification}
          </Link>
        }
      />

      {user.is_blocked && (
        <div className="alert alert-danger" role="alert">
          <span>{ar.blockedAccount}</span>
        </div>
      )}

      <div className="grid-2">
        <section className="card">
          <h2>{ar.accountInfo}</h2>
          <dl className="kv">
            <dt>{ar.displayName}</dt>
            <dd>{user.display_name}</dd>
            <dt>{ar.email}</dt>
            <dd className="ltr">{user.email}</dd>
            <dt>{ar.city}</dt>
            <dd>{user.city}</dd>
            <dt>{ar.experienceYears}</dt>
            <dd>{user.experience_years}</dd>
            <dt>{ar.phone}</dt>
            <dd className="ltr">{user.phone ?? "—"}</dd>
            <dt>{ar.role}</dt>
            <dd>{user.role === "admin" ? ar.adminRole : ar.userRole}</dd>
            <dt>نوع الحساب</dt>
            <dd>
              {accountType === "buyer"
                ? "مشتري"
                : accountType === "seller"
                  ? "بائع"
                  : accountType === "both"
                    ? "مشتري وبائع"
                    : "غير محدد"}
            </dd>
            <dt>{ar.memberSince}</dt>
            <dd>{formatDate(user.created_at)}</dd>
          </dl>
        </section>

        <section className="card stack-sm">
          <div className="card-head">
            <h2>{ar.verificationTitle}</h2>
            <Link className="btn btn-sm" href="/verification">
              {ar.verification}
            </Link>
          </div>
          {verifications.length === 0 ? (
            <p className="muted" style={{ margin: 0 }}>
              {ar.verificationNotSent}
            </p>
          ) : (
            <ul className="stack-sm" style={{ listStyle: "none", padding: 0, margin: 0 }}>
              {verifications.map((item) => (
                <li className="row-between" key={item.id}>
                  <span>{verificationKindLabels[item.kind]}</span>
                  <StatusBadge
                    label={verificationStatusLabels[item.status]}
                    tone={
                      item.status === "verified"
                        ? "verified"
                        : item.status === "rejected" || item.status === "revoked"
                          ? "danger"
                          : "warn"
                    }
                  />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="card stack-sm">
        <h2>نوع الحساب</h2>
        <p className="muted small" style={{ margin: 0 }}>
          اختر كيف تستخدم الموقع. يمكنك التبديل بين وضع المشتري والبائع في أي وقت.
        </p>
        <div className="row">
          {(["buyer", "seller", "both"] as const).map((type) => (
            <button
              key={type}
              type="button"
              className={`btn${accountType === type ? " btn-primary" : ""}`}
              onClick={() => void setAccountType(type)}
            >
              {type === "buyer" ? "مشتري" : type === "seller" ? "بائع" : "كلاهما"}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
