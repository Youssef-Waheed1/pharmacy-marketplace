import Link from "next/link";
import { LogoMark } from "@/components/Icons";
import { ar } from "@/lib/strings";

export default function NotFound() {
  return (
    <div className="page">
      <div className="nf">
        <div className="nf-code" aria-hidden="true">
          404
        </div>
        <h1>{ar.notFoundTitle}</h1>
        <p className="lead" style={{ maxWidth: "46ch" }}>
          {ar.notFoundText}
        </p>
        <div className="row" style={{ justifyContent: "center", marginTop: 8 }}>
          <Link className="btn btn-primary" href="/">
            {ar.backHome}
          </Link>
          <Link className="btn" href="/listings">
            {ar.notFoundCta}
          </Link>
        </div>
        <span
          className="brand-mark"
          style={{ marginTop: 18, background: "var(--olive)", color: "var(--bone)" }}
          aria-hidden="true"
        >
          <LogoMark />
        </span>
      </div>
    </div>
  );
}
