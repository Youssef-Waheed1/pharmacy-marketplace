"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorState, Field } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { ar } from "@/lib/strings";
import type { ListingManage, ListingPayload } from "@/lib/types";
import { useSession } from "@/lib/useSession";

export default function NewListingPage() {
  const router = useRouter();
  const { loading, user, sellerVerified } = useSession({ requireAuth: true });
  const [form, setForm] = useState({
    area: "",
    price: "",
    size_sqm: "",
    summary: "",
    pharmacy_name: "",
    exact_address: "",
    phone: "",
    whatsapp: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(field: keyof typeof form) {
    return (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm((prev) => ({ ...prev, [field]: event.target.value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const payload: ListingPayload = {
        listing_type: "sale",
        area: form.area,
        price: Number(form.price),
        size_sqm: Number(form.size_sqm),
        summary: form.summary,
        private: {
          pharmacy_name: form.pharmacy_name,
          exact_address: form.exact_address,
          phone: form.phone,
          whatsapp: form.whatsapp.trim() ? form.whatsapp.trim() : null,
        },
      };
      const created = await api<ListingManage>("/listings", {
        method: "POST",
        body: payload,
      });
      router.replace(`/seller/listings/${created.id}?created=1`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="page">
        <p>{ar.loading}</p>
      </div>
    );
  }
  if (user && !sellerVerified) {
    return (
      <div className="page stack">
        <div className="panel-note">{ar.sellerNotVerified}</div>
        <Link className="btn btn-primary" href="/verification">
          {ar.goVerify}
        </Link>
      </div>
    );
  }

  return (
    <div className="page stack">
      <Link href="/seller/listings" className="small">
        {ar.back}
      </Link>
      <h1>{ar.newListing}</h1>
      {error && <ErrorState message={error} />}
      <form onSubmit={submit}>
        <section className="card">
          <h2>{ar.publicFields}</h2>
          <Field label={ar.areaLabel}>
            <input
              required
              minLength={2}
              maxLength={120}
              value={form.area}
              onChange={update("area")}
              disabled={busy}
            />
          </Field>
          <Field label={`${ar.priceLabel} (جنيه)`}>
            <input
              type="number"
              required
              min={1}
              value={form.price}
              onChange={update("price")}
              disabled={busy}
            />
          </Field>
          <Field label={`${ar.sizeLabel} (م²)`}>
            <input
              type="number"
              required
              min={1}
              value={form.size_sqm}
              onChange={update("size_sqm")}
              disabled={busy}
            />
          </Field>
          <Field label={ar.summaryLabel} hint={ar.inquiryHint}>
            <textarea
              required
              minLength={10}
              maxLength={2000}
              value={form.summary}
              onChange={update("summary")}
              disabled={busy}
            />
          </Field>
        </section>
        <section className="card" style={{ marginTop: 14 }}>
          <h2>{ar.privateFields}</h2>
          <p className="muted small">{ar.homeTrust1}</p>
          <Field label={ar.pharmacyName}>
            <input
              required
              maxLength={150}
              value={form.pharmacy_name}
              onChange={update("pharmacy_name")}
              disabled={busy}
            />
          </Field>
          <Field label={ar.exactAddress}>
            <input
              required
              minLength={5}
              maxLength={300}
              value={form.exact_address}
              onChange={update("exact_address")}
              disabled={busy}
            />
          </Field>
          <Field label={ar.phone}>
            <input
              required
              minLength={5}
              maxLength={30}
              type="tel"
              value={form.phone}
              onChange={update("phone")}
              disabled={busy}
            />
          </Field>
          <Field label={ar.phoneOptional.replace("رقم الهاتف", "واتساب")}>
            <input
              maxLength={30}
              type="tel"
              value={form.whatsapp}
              onChange={update("whatsapp")}
              disabled={busy}
            />
          </Field>
        </section>
        <div className="row" style={{ marginTop: 14 }}>
          <button type="submit" className="btn btn-primary" disabled={busy}>
            {busy ? ar.loading : ar.createListing}
          </button>
        </div>
      </form>
    </div>
  );
}
