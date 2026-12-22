"use client";

import Link from "next/link";
import { useSession } from "@/lib/useSession";
import { ar } from "@/lib/strings";

export default function Header() {
  const session = useSession();
  const { loading, user, buyerVerified, sellerVerified, isAdmin, logout } = session;

  return (
    <header className="header">
      <div className="header-inner">
        <Link className="brand" href="/">
          {ar.appName}
        </Link>
        <nav className="nav" aria-label="التنقل الرئيسي">
          <Link href="/">{ar.home}</Link>
          <Link href="/listings">{ar.listings}</Link>
          {!loading && !user && (
            <>
              <Link href="/login">{ar.login}</Link>
              <Link href="/register">{ar.register}</Link>
            </>
          )}
          {user && (
            <>
              {isAdmin && <Link href="/admin">{ar.admin}</Link>}
              {buyerVerified && <Link href="/inquiries">{ar.myInquiries}</Link>}
              {sellerVerified && (
                <>
                  <Link href="/seller/listings">{ar.myListings}</Link>
                  <Link href="/seller/inquiries">{ar.sellerInquiries}</Link>
                </>
              )}
              <Link href="/verification">{ar.verification}</Link>
              <Link href="/profile">{ar.profile}</Link>
              <button type="button" className="btn btn-sm" onClick={logout}>
                {ar.logout}
              </button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
