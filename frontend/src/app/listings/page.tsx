"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { EmptyState, ErrorState, Field, LoadingState, StatusBadge } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { formatPrice } from "@/lib/format";
import { ar } from "@/lib/strings";
import type { ListingListResponse } from "@/lib/types";

const PAGE_SIZE = 9;

export default function ListingsPage() {
  const [area, setArea] = useState("");
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListingListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async (nextPage: number, filters: { area: string; minPrice: string; maxPrice: string }) => {
    setLoading(true);
    setError(null);
    const params = new URLSearchParams();
    params.set("page", String(nextPage));
    params.set("size", String(PAGE_SIZE));
    if (filters.area.trim()) params.set("area", filters.area.trim());
    if (filters.minPrice) params.set("min_price", filters.minPrice);
    if (filters.maxPrice) params.set("max_price", filters.maxPrice);
    try {
      const result = await api<ListingListResponse>(`/listings?${params.toString()}`, { auth: false });
      setData(result);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load(1, { area: "", minPrice: "", maxPrice: "" });
  }, [load]);

  function search(event: React.FormEvent) {
    event.preventDefault();
    setPage(1);
    void load(1, { area, minPrice, maxPrice });
  }

  function clearFilters() {
    setArea("");
    setMinPrice("");
    setMaxPrice("");
    setPage(1);
    void load(1, { area: "", minPrice: "", maxPrice: "" });
  }

  function goTo(nextPage: number) {
    setPage(nextPage);
    void load(nextPage, { area, minPrice, maxPrice });
  }

  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="page stack">
      <h1>{ar.listingsTitle}</h1>
      <form className="card" onSubmit={search}>
        <div className="grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))" }}>
          <Field label={ar.searchArea}>
            <input value={area} onChange={(e) => setArea(e.target.value)} disabled={loading} />
          </Field>
          <Field label={ar.minPrice}>
            <input
              type="number"
              min={0}
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              disabled={loading}
            />
          </Field>
          <Field label={ar.maxPrice}>
            <input
              type="number"
              min={0}
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              disabled={loading}
            />
          </Field>
        </div>
        <div className="row">
          <button type="submit" className="btn btn-primary" disabled={loading}>
            {ar.search}
          </button>
          <button type="button" className="btn" onClick={clearFilters} disabled={loading}>
            {ar.clearFilters}
          </button>
        </div>
      </form>

      {loading && <LoadingState />}
      {error && <ErrorState message={error} onRetry={() => load(page, { area, minPrice, maxPrice })} />}
      {!loading && !error && data && (
        <>
          <p className="muted">
            {ar.totalResults}: {data.total}
          </p>
          {data.items.length === 0 ? (
            <EmptyState />
          ) : (
            <div className="grid">
              {data.items.map((listing) => (
                <article className="card stack" key={listing.id}>
                  <div className="row" style={{ justifyContent: "space-between" }}>
                    <strong>{listing.area}</strong>
                    <StatusBadge label={ar.verifiedBadge} accent />
                  </div>
                  <div>{formatPrice(listing.price)}</div>
                  <div className="muted small">
                    {ar.sizeLabel}: {listing.size_sqm} م²
                  </div>
                  <p className="small">{listing.summary}</p>
                  <Link className="btn btn-primary btn-sm" href={`/listings/${listing.id}`}>
                    {ar.listingTitle}
                  </Link>
                </article>
              ))}
            </div>
          )}
          <div className="row" style={{ justifyContent: "space-between" }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => goTo(page - 1)}
              disabled={page <= 1 || loading}
            >
              {ar.prevPage}
            </button>
            <span className="muted small">
              {ar.page} {page} / {totalPages}
            </span>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => goTo(page + 1)}
              disabled={page >= totalPages || loading}
            >
              {ar.nextPage}
            </button>
          </div>
        </>
      )}
    </div>
  );
}
