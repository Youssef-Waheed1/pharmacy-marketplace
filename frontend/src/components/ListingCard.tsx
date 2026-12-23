import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { CheckIcon, MapPinIcon, RulerIcon } from "@/components/Icons";
import { StatusBadge } from "@/components/PageState";
import { ar } from "@/lib/strings";
import type { ListingPublic } from "@/lib/types";

export default function ListingCard({
  listing,
  animateBadge = false,
}: {
  listing: ListingPublic;
  animateBadge?: boolean;
}) {
  const ref = useRef<HTMLElement>(null);
  const [badgeIn, setBadgeIn] = useState(false);

  // Landing only: draw the check on the verified badge the first time the card
  // scrolls into view. Everywhere else the badge is static.
  useEffect(() => {
    if (!animateBadge) return;
    const el = ref.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setBadgeIn(true);
          observer.disconnect();
        }
      },
      { threshold: 0.3 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [animateBadge]);

  return (
    <article className="listing-card" ref={ref}>
      <div className="listing-head">
        <h3 className="listing-title">{listing.area}</h3>
        {animateBadge ? (
          <span className={`badge badge-verified listing-badge${badgeIn ? " is-in" : ""}`}>
            <CheckIcon className="badge-check" />
            {ar.verifiedBadge}
          </span>
        ) : (
          <StatusBadge label={ar.verifiedBadge} tone="verified" />
        )}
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
