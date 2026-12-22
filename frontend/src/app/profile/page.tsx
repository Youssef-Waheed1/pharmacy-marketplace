"use client";

import Link from "next/link";
import { ErrorState, LoadingState, StatusBadge } from "@/components/PageState";
import { formatDate } from "@/lib/format";
import { verificationKindLabels, verificationStatusLabels } from "@/lib/labels";
import { ar } from "@/lib/strings";
import { useSession } from "@/lib/useSession";

export default function ProfilePage() {
  const session = useSession({ requireAuth: true });
  const { loading, user, verifications } = session;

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
      <h1>{ar.profileTitle}</h1>
      {user.is_blocked && (
        <div className="alert" role="alert">
          <span className="alert-icon" aria-hidden="true">
            {ar.errorIcon}
          </span>
          <div>{ar.blockedAccount}</div>
        </div>
      )}
      <section className="card">
        <h2>{ar.accountInfo}</h2>
        <dl className="kv">
          <dt>{ar.displayName}</dt>
          <dd>{user.display_name}</dd>
          <dt>{ar.email}</dt>
          <dd>{user.email}</dd>
          <dt>{ar.city}</dt>
          <dd>{user.city}</dd>
          <dt>{ar.experienceYears}</dt>
          <dd>{user.experience_years}</dd>
          <dt>{ar.phone}</dt>
          <dd>{user.phone ?? "—"}</dd>
          <dt>{ar.role}</dt>
          <dd>{user.role === "admin" ? ar.adminRole : ar.userRole}</dd>
          <dt>{ar.memberSince}</dt>
          <dd>{formatDate(user.created_at)}</dd>
        </dl>
      </section>

      <section className="card stack">
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h2>{ar.verificationTitle}</h2>
          <Link className="btn btn-primary btn-sm" href="/verification">
            {ar.verification}
          </Link>
        </div>
        {verifications.length === 0 ? (
          <p className="muted">{ar.verificationNotSent}</p>
        ) : (
          <div className="stack">
            {verifications.map((item) => (
              <div className="row" key={item.id}>
                <span>{verificationKindLabels[item.kind]}</span>
                <StatusBadge
                  label={verificationStatusLabels[item.status]}
                  accent={item.status === "verified"}
                />
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
