import Link from "next/link";
import { MapPinIcon, RulerIcon } from "@/components/Icons";
import { StatusBadge } from "@/components/PageState";
import { ar } from "@/lib/strings";
import type { ListingPublic } from "@/lib/types";

export default function ListingCard({ listing }: { listing: ListingPublic }) {
  return (
    <article className="listing-card">
      <div className="listing-head">
        <h3 className="listing-title">{listing.area}</h3>
        <StatusBadge label={ar.verifiedBadge} tone="verified" />
      </div>
      <div className="listing-price">
        <span className="ltr">{listing.price.toLocaleString("en-US")}</span> جنيه
      </div>
      <div className="listing-meta">
        <span>
          <MapPinIcon />
          {listing.area}
        </span>
        <span>
          <RulerIcon />
          {listing.size_sqm} م²
        </span>
      </div>
      <p className="listing-summary">{listing.summary}</p>
      <div className="listing-foot">
        <span className="listing-count">{ar.listingDescription}</span>
        <Link className="btn btn-outline btn-sm" href={`/listings/${listing.id}`}>
          {ar.viewDetails}
        </Link>
      </div>
    </article>
  );
}
