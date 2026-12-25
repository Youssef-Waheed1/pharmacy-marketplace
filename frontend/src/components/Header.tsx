"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CloseIcon, LogoMark, MenuIcon } from "@/components/Icons";
import { useSession } from "@/lib/useSession";
import { ar } from "@/lib/strings";

interface NavItem {
  href: string;
  label: string;
  dot?: boolean;
}

export default function Header() {
  const session = useSession();
  const {
    loading,
    user,
    buyerVerified,
    sellerVerified,
    isAdmin,
    logout,
    accountType,
    mode,
    setMode,
    setAccountType,
  } = session;
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [promptChoice, setPromptChoice] = useState<"buyer" | "seller" | "both" | null>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  const isActive = (href: string) =>
    pathname === href || (href !== "/" && pathname.startsWith(`${href}/`));

  const buyerMode = mode === "buyer";
  const sellerMode = mode === "seller";

  const mainLinks: NavItem[] = [
    { href: "/", label: ar.home },
    { href: "/listings", label: ar.listings },
  ];

  const accountLinks: NavItem[] = [];
  if (user) {
    if (isAdmin) accountLinks.push({ href: "/admin", label: ar.admin });
    if (buyerMode && buyerVerified) accountLinks.push({ href: "/inquiries", label: ar.myInquiries, dot: true });
    if (sellerMode && sellerVerified) {
      accountLinks.push({ href: "/seller/listings", label: ar.myListings, dot: true });
      accountLinks.push({ href: "/seller/inquiries", label: ar.sellerInquiries });
    }
    accountLinks.push({ href: "/verification", label: ar.verification });
    accountLinks.push({ href: "/profile", label: ar.profile });
  }

  function linkClass(href: string, extra = "") {
    return `nav-link${isActive(href) ? " active" : ""}${extra ? ` ${extra}` : ""}`;
  }

  function renderLink(item: NavItem) {
    return (
      <Link key={item.href} href={item.href} className={linkClass(item.href)}>
        {item.label}
        {item.dot && <span className="nav-dot" aria-hidden="true" />}
      </Link>
    );
  }

  function renderModeSwitcher() {
    if (!user || accountType !== "both") return null;
    return (
      <div className="mode-switcher" role="group" aria-label="وضع الحساب">
        <button
          type="button"
          className={`mode-btn${buyerMode ? " is-active" : ""}`}
          aria-pressed={buyerMode}
          onClick={() => setMode("buyer")}
        >
          مشتري
        </button>
        <button
          type="button"
          className={`mode-btn${sellerMode ? " is-active" : ""}`}
          aria-pressed={sellerMode}
          onClick={() => setMode("seller")}
        >
          بائع
        </button>
      </div>
    );
  }

  async function chooseAccountType(type: "buyer" | "seller" | "both") {
    setPromptChoice(type);
    try {
      await setAccountType(type);
    } finally {
      setPromptChoice(null);
    }
  }

  const showPrompt = !!user && !isAdmin && accountType === null;

  return (
    <>
      <header className="site-header">
        <div className="header-inner">
          <Link className="brand" href="/">
            <span className="brand-mark" aria-hidden="true">
              <LogoMark />
            </span>
            <span className="brand-text">
              {ar.appName}
              <small>{ar.brandTagline}</small>
            </span>
          </Link>

          <nav className="nav" aria-label={ar.mainNav}>
            {mainLinks.map(renderLink)}
            {renderModeSwitcher()}
            {!loading && !user && (
              <>
                <Link className="nav-outline" href="/login">
                  {ar.login}
                </Link>
                <Link className="nav-cta" href="/register">
                  {ar.register}
                </Link>
              </>
            )}
            {user && (
              <>
                {accountLinks.map(renderLink)}
                <button type="button" className="nav-logout" onClick={logout}>
                  {ar.logout}
                </button>
              </>
            )}
          </nav>

          <button
            type="button"
            className="nav-toggle"
            aria-label={open ? ar.closeMenu : ar.openMenu}
            aria-expanded={open}
            aria-controls="mobile-nav"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? <CloseIcon width={22} height={22} /> : <MenuIcon width={22} height={22} />}
          </button>
        </div>

        <div id="mobile-nav" className={`mobile-nav${open ? " open" : ""}`} aria-hidden={!open}>
          <nav className="mobile-nav-inner" aria-label={ar.mainNav}>
            {mainLinks.map(renderLink)}
            {renderModeSwitcher()}
            {!loading && !user && (
              <>
                <Link className="nav-outline" href="/login">
                  {ar.login}
                </Link>
                <Link className="nav-cta" href="/register">
                  {ar.register}
                </Link>
              </>
            )}
            {user && (
              <>
                {accountLinks.map(renderLink)}
                <button type="button" className="nav-logout" onClick={logout}>
                  {ar.logout}
                </button>
              </>
            )}
          </nav>
        </div>
      </header>

      {showPrompt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="اختيار نوع الحساب"
          style={{
            position: "fixed",
            inset: 0,
            background: "rgba(0,0,0,0.45)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: "var(--s4)",
          }}
        >
          <div className="card stack" style={{ maxWidth: 420, width: "100%" }}>
            <h2 style={{ margin: 0 }}>اختر نوع حسابك</h2>
            <p className="muted small" style={{ margin: 0 }}>
              يمكنك تغيير هذا لاحقًا من صفحة حسابي.
            </p>
            <div className="stack-sm">
              {(["buyer", "seller", "both"] as const).map((type) => (
                <button
                  key={type}
                  type="button"
                  className="btn btn-primary"
                  disabled={promptChoice !== null}
                  onClick={() => void chooseAccountType(type)}
                >
                  {promptChoice === type
                    ? ar.loading
                    : type === "buyer"
                      ? "مشتري"
                      : type === "seller"
                        ? "بائع"
                        : "كلاهما (مشتري وبائع)"}
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
