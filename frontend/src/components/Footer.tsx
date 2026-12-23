"use client";

import Link from "next/link";
import { LogoMark } from "@/components/Icons";
import { useSession } from "@/lib/useSession";
import { ar } from "@/lib/strings";

export default function Footer() {
  const { user, buyerVerified, sellerVerified, mode } = useSession();
  const buyerMode = mode === "buyer";
  const sellerMode = mode === "seller";

  return (
    <footer className="site-footer">
      <div className="footer-inner">
        <div className="footer-grid">
          <div>
            <div className="footer-brand">
              <span className="brand-mark" aria-hidden="true">
                <LogoMark />
              </span>
              {ar.appName}
            </div>
            <p className="small" style={{ margin: 0 }}>
              {ar.appDescription}
            </p>
          </div>

          <div className="footer-col">
            <h3>{ar.footerLinksTitle}</h3>
            <ul className="footer-links">
              <li>
                <Link href="/listings">{ar.listings}</Link>
              </li>
              {user && buyerMode && buyerVerified && (
                <li>
                  <Link href="/inquiries">{ar.myInquiries}</Link>
                </li>
              )}
              {user && sellerMode && sellerVerified && (
                <li>
                  <Link href="/seller/listings">{ar.myListings}</Link>
                </li>
              )}
              {user && (
                <>
                  <li>
                    <Link href="/verification">{ar.verification}</Link>
                  </li>
                  <li>
                    <Link href="/profile">{ar.profile}</Link>
                  </li>
                </>
              )}
              {!user && (
                <li>
                  <Link href="/register">{ar.register}</Link>
                </li>
              )}
            </ul>
          </div>

          <div className="footer-col">
            <h3>{ar.footerProtectTitle}</h3>
            <ul className="footer-links">
              <li>{ar.homeTrust1}</li>
              <li>{ar.homeTrust2}</li>
              <li>{ar.homeTrust3}</li>
            </ul>
          </div>
        </div>

        <div className="footer-bottom">
          <span>
            © {new Date().getFullYear()} {ar.appName}
          </span>
          <span>{ar.footerNote}</span>
        </div>
      </div>
    </footer>
  );
}
