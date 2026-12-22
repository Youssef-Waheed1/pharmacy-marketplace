import Link from "next/link";
import { ar } from "@/lib/strings";

export default function HomePage() {
  return (
    <div className="page stack">
      <section className="card stack">
        <h1>{ar.homeTitle}</h1>
        <p>{ar.homeSubtitle}</p>
        <div className="row">
          <Link className="btn btn-primary" href="/listings">
            {ar.homeBrowse}
          </Link>
          <Link className="btn" href="/register">
            {ar.register}
          </Link>
        </div>
      </section>

      <section className="card stack">
        <h2>{ar.homeHowTitle}</h2>
        <ol className="stack" style={{ paddingInlineStart: 20, gap: 6 }}>
          <li>{ar.homeHow1}</li>
          <li>{ar.homeHow2}</li>
          <li>{ar.homeHow3}</li>
          <li>{ar.homeHow4}</li>
        </ol>
      </section>

      <section className="card stack">
        <h2>{ar.homeTrustTitle}</h2>
        <ul className="stack" style={{ paddingInlineStart: 20, gap: 6 }}>
          <li>{ar.homeTrust1}</li>
          <li>{ar.homeTrust2}</li>
          <li>{ar.homeTrust3}</li>
        </ul>
        <div className="row">
          <Link className="btn btn-primary" href="/listings">
            {ar.homeCta}
          </Link>
        </div>
      </section>
    </div>
  );
}
