import Link from "next/link";
import { ArrowLeftIcon, LogoMark, MapPinIcon, RulerIcon } from "@/components/Icons";
import { formatPrice } from "@/lib/format";
import { ar } from "@/lib/strings";
import type { ListingPublic } from "@/lib/types";

export default function ListingCard({ listing }: { listing: ListingPublic }) {
  return (
    <article className="listing-card">
      <div className="listing-cover">
        <span className="cover-mark" aria-hidden="true">
          <LogoMark />
        </span>
        <span className="badge badge-accent">{ar.verifiedBadge}</span>
      </div>
      <div className="listing-body">
        <h3 style={{ margin: 0, fontSize: "1.05rem" }}>{listing.area}</h3>
        <div className="price">{formatPrice(listing.price)}</div>
        <div className="chips">
          <span className="chip">
            <MapPinIcon />
            {listing.area}
          </span>
          <span className="chip">
            <RulerIcon />
            {listing.size_sqm} م²
          </span>
        </div>
        <p className="listing-summary">{listing.summary}</p>
        <div className="listing-foot">
          <Link className="listing-more" href={`/listings/${listing.id}`}>
            {ar.viewDetails}
            <ArrowLeftIcon width={16} height={16} />
          </Link>
        </div>
      </div>
    </article>
  );
}
