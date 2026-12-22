"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import { SearchIcon } from "@/components/Icons";
import ListingCard from "@/components/ListingCard";
import {
  EmptyState,
  ErrorState,
  Field,
  LoadingState,
  PageHeader,
  SkeletonCards,
} from "@/components/PageState";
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

  const hasFilters = area.trim() !== "" || minPrice !== "" || maxPrice !== "";
  const totalPages = data ? Math.max(1, Math.ceil(data.total / PAGE_SIZE)) : 1;

  return (
    <div className="page stack">
      <PageHeader title={ar.listingsTitle} subtitle={ar.listingsHeaderSubtitle} />

      <form className="card" onSubmit={search} aria-label={ar.filterTitle}>
        <div className="filter-bar">
          <Field label={ar.searchArea} htmlFor="filter-area" required>
            <input
              id="filter-area"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              disabled={loading}
              placeholder={ar.heroSearchPlaceholder}
            />
          </Field>
          <Field label={ar.minPrice} htmlFor="filter-min">
            <input
              id="filter-min"
              type="number"
              min={0}
              inputMode="numeric"
              className="input-ltr"
              value={minPrice}
              onChange={(e) => setMinPrice(e.target.value)}
              disabled={loading}
            />
          </Field>
          <Field label={ar.maxPrice} htmlFor="filter-max">
            <input
              id="filter-max"
              type="number"
              min={0}
              inputMode="numeric"
              className="input-ltr"
              value={maxPrice}
              onChange={(e) => setMaxPrice(e.target.value)}
              disabled={loading}
            />
          </Field>
          <div className="form-actions" style={{ marginTop: 0 }}>
            <button type="submit" className="btn btn-primary" disabled={loading}>
              <SearchIcon />
              {ar.search}
            </button>
            {hasFilters && (
              <button type="button" className="btn btn-ghost" onClick={clearFilters} disabled={loading}>
                {ar.clearFilters}
              </button>
            )}
          </div>
        </div>
      </form>

      {loading && (
        <>
          <LoadingState text={ar.loadingListings} />
          <SkeletonCards count={6} />
        </>
      )}
      {error && <ErrorState message={error} onRetry={() => load(page, { area, minPrice, maxPrice })} />}
      {!loading && !error && data && (
        <>
          <p className="listing-count" style={{ margin: 0 }} role="status">
            {ar.totalResults}: <strong>{data.total}</strong>
          </p>

          {data.items.length === 0 ? (
            <EmptyState
              title={hasFilters ? ar.noResultsTitle : ar.noListingsTitle}
              text={hasFilters ? ar.noResultsText : ar.featuredEmpty}
            >
              {hasFilters && (
                <button type="button" className="btn btn-sm" onClick={clearFilters}>
                  {ar.clearFilters}
                </button>
              )}
            </EmptyState>
          ) : (
            <div className="grid">
              {data.items.map((listing) => (
                <ListingCard key={listing.id} listing={listing} />
              ))}
            </div>
          )}

          {totalPages > 1 && (
            <div className="row-between">
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => goTo(page - 1)}
                disabled={page <= 1}
              >
                {ar.prevPage}
              </button>
              <span className="muted small" aria-live="polite">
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
          )}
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
