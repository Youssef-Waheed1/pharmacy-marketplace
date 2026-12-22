import Link from "next/link";
import { ar } from "@/lib/strings";

export default function NotFound() {
  return (
    <div className="page stack">
      <h1>{ar.notFoundTitle}</h1>
      <p className="muted">{ar.notFoundText}</p>
      <Link className="btn btn-primary" href="/">
        {ar.backHome}
      </Link>
    </div>
  );
}
