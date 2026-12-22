"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { SearchIcon } from "@/components/Icons";
import ListingCard from "@/components/ListingCard";
import { EmptyState, ErrorState, Field, LoadingState, SkeletonCards } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { ar } from "@/lib/strings";
import type { ListingListResponse } from "@/lib/types";

const PAGE_SIZE = 9;

function ListingsInner() {
  const searchParams = useSearchParams();
  const initialArea = searchParams.get("area") ?? "";
  const started = useRef(false);

  const [area, setArea] = useState(initialArea);
  const [minPrice, setMinPrice] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<ListingListResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(
    async (nextPage: number, filters: { area: string; minPrice: string; maxPrice: string }) => {
      setLoading(true);
      setError(null);
      const params = new URLSearchParams();
      params.set("page", String(nextPage));
      params.set("size", String(PAGE_SIZE));
      if (filters.area.trim()) params.set("area", filters.area.trim());
      if (filters.minPrice) params.set("min_price", filters.minPrice);
      if (filters.maxPrice) params.set("max_price", filters.maxPrice);
      try {
        const result = await api<ListingListResponse>(`/listings?${params.toString()}`, {
          auth: false,
        });
        setData(result);
      } catch (err) {
        setError(errorMessage(err));
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    if (started.current) return;
    started.current = true;
    void load(1, { area: initialArea, minPrice: "", maxPrice: "" });
  }, [initialArea, load]);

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
    <div className="page stack" style={{ gap: 22 }}>
      <div>
        <span className="eyebrow">{ar.listings}</span>
        <h1>{ar.listingsTitle}</h1>
        <p className="lead" style={{ margin: 0 }}>
          {ar.listingsHeaderSubtitle}
        </p>
      </div>

      <form className="card" onSubmit={search}>
        <div
          className="grid"
          style={{ gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 12 }}
        >
          <Field label={ar.searchArea}>
            <input
              value={area}
              onChange={(e) => setArea(e.target.value)}
              disabled={loading}
              placeholder={ar.heroSearchPlaceholder}
            />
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
        <div className="row" style={{ marginTop: 4 }}>
          <button type="submit" className="btn btn-primary" disabled={loading}>
            <SearchIcon width={18} height={18} />
            {ar.search}
          </button>
          <button type="button" className="btn" onClick={clearFilters} disabled={loading}>
            {ar.clearFilters}
          </button>
        </div>
      </form>

      {loading && <SkeletonCards count={6} />}
      {error && <ErrorState message={error} onRetry={() => load(page, { area, minPrice, maxPrice })} />}
      {!loading && !error && data && (
        <>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong style={{ color: "var(--olive)" }}>
              {ar.totalResults}: <span>{data.total}</span>
            </strong>
          </div>

          {data.items.length === 0 ? (
            <EmptyState icon="🔍" title={ar.listingsTitle}>
              <button type="button" className="btn btn-sm" onClick={clearFilters}>
                {ar.clearFilters}
              </button>
            </EmptyState>
          ) : (
            <div className="grid">
              {data.items.map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
            </div>
          )}

          <div className="row" style={{ justifyContent: "space-between", marginTop: 4 }}>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => goTo(page - 1)}
              disabled={page <= 1}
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
              disabled={page >= totalPages}
            >
              {ar.nextPage}
            </button>
          </div>
        </>
      )}
    </div>
  );
}

export default function ListingsPage() {
  return (
    <Suspense
      fallback={
        <div className="page">
          <LoadingState />
        </div>
      }
    >
      <ListingsInner />
    </Suspense>
  );
}
