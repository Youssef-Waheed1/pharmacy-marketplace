"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AlertIcon, ArrowLeftIcon } from "@/components/Icons";
import { Stepper, type Step } from "@/components/Progress";
import { ErrorState, Field, LoadingState, PageHeader } from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { ar } from "@/lib/strings";
import type { ListingManage, ListingPayload } from "@/lib/types";
import { useSession } from "@/lib/useSession";
import ModeNotice from "@/components/ModeNotice";

type FormState = {
  area: string;
  price: string;
  size_sqm: string;
  summary: string;
  pharmacy_name: string;
  exact_address: string;
  phone: string;
  whatsapp: string;
};

type Errors = Partial<Record<keyof FormState, string>>;

const STEP_FIELDS: Array<Array<keyof FormState>> = [
  ["area", "price", "size_sqm"],
  ["summary"],
  ["pharmacy_name", "exact_address", "phone", "whatsapp"],
];

function validateStep(step: number, form: FormState): Errors {
  const errors: Errors = {};
  if (step === 0) {
    if (form.area.trim().length < 2) errors.area = "اكتب اسم المنطقة (حرفان على الأقل).";
    if (!form.price || Number(form.price) < 1) errors.price = "اكتب سعرًا صحيحًا أكبر من صفر.";
    if (!form.size_sqm || Number(form.size_sqm) < 1) errors.size_sqm = "اكتب مساحة صحيحة أكبر من صفر.";
  }
  if (step === 1) {
    const text = form.summary.trim();
    if (text.length < 10) errors.summary = "اكتب وصفًا من 10 أحرف على الأقل.";
    else if (text.length > 2000) errors.summary = "الوصف أطول من 2000 حرف.";
  }
  if (step === 2) {
    if (!form.pharmacy_name.trim()) errors.pharmacy_name = "اكتب اسم الصيدلية.";
    if (form.exact_address.trim().length < 5) errors.exact_address = "اكتب العنوان الدقيق (5 أحرف على الأقل).";
    if (form.phone.trim().length < 5) errors.phone = "اكتب رقم هاتف صحيح.";
  }
  return errors;
}

export default function NewListingPage() {
  const router = useRouter();
  const { loading, user, sellerVerified } = useSession({ requireAuth: true });
  const [step, setStep] = useState(0);
  const [form, setForm] = useState<FormState>({
    area: "",
    price: "",
    size_sqm: "",
    summary: "",
    pharmacy_name: "",
    exact_address: "",
    phone: "",
    whatsapp: "",
  });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(field: keyof FormState) {
    return (event: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
      setForm((prev) => ({ ...prev, [field]: event.target.value }));
      if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
    };
  }

  function next() {
    const stepErrors = validateStep(step, form);
    setErrors(stepErrors);
    if (Object.keys(stepErrors).length > 0) return;
    setStep((value) => Math.min(value + 1, 2));
  }

  function back() {
    setErrors({});
    setStep((value) => Math.max(value - 1, 0));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    for (let index = 0; index < STEP_FIELDS.length; index += 1) {
      const stepErrors = validateStep(index, form);
      if (Object.keys(stepErrors).length > 0) {
        setErrors(stepErrors);
        setStep(index);
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      const payload: ListingPayload = {
        listing_type: "sale",
        area: form.area.trim(),
        price: Number(form.price),
        size_sqm: Number(form.size_sqm),
        summary: form.summary.trim(),
        private: {
          pharmacy_name: form.pharmacy_name.trim(),
          exact_address: form.exact_address.trim(),
          phone: form.phone.trim(),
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

  if (loading || !user) {
    return (
      <div className="page">
        <LoadingState />
      </div>
    );
  }
  if (!sellerVerified) {
    return (
      <div className="page stack">
        <div className="panel-note panel-note-warn">{ar.sellerNotVerified}</div>
        <div>
          <Link className="btn btn-primary" href="/verification">
            {ar.goVerify}
          </Link>
        </div>
      </div>
    );
  }

  const hasErrors = Object.values(errors).some(Boolean);

  const steps: Step[] = [
    { label: ar.stepBasicsTitle, note: ar.stepBasicsNote, state: step === 0 ? "current" : "done" },
    { label: ar.stepSummaryTitle, note: ar.stepSummaryNote, state: step === 1 ? "current" : step > 1 ? "done" : "todo" },
    { label: ar.stepPrivateTitle, note: ar.stepPrivateNote, state: step === 2 ? "current" : "todo" },
  ];

  return (
    <div className="page stack">
      <ModeNotice required="seller" />
      <PageHeader
        title={ar.newListing}
        subtitle={ar.newListingLead}
        back={
          <Link href="/seller/listings" className="back-link">
            <ArrowLeftIcon width={16} height={16} />
            {ar.myListings}
          </Link>
        }
      />

      <section className="card">
        <Stepper steps={steps} label={ar.newListing} />
      </section>

      {error && <ErrorState message={error} />}
      {hasErrors && (
        <div className="alert alert-danger" role="alert">
          <AlertIcon />
          <span>{ar.fixErrors}</span>
        </div>
      )}

      <form onSubmit={submit} noValidate>
        <section className="card">
          <h2>{step === 0 ? ar.stepBasicsTitle : step === 1 ? ar.stepSummaryTitle : ar.stepPrivateTitle}</h2>

          {step === 0 && (
            <div className="form-grid">
              <Field label={ar.areaLabel} htmlFor="listing-area" error={errors.area} required>
                <input
                  id="listing-area"
                  required
                  minLength={2}
                  maxLength={120}
                  value={form.area}
                  aria-invalid={errors.area ? true : undefined}
                  onChange={update("area")}
                  disabled={busy}
                  placeholder="مثال: مدينة نصر"
                />
              </Field>
              <Field label={ar.priceLabel} htmlFor="listing-price" hint={ar.priceHint} error={errors.price} required>
                <input
                  id="listing-price"
                  type="number"
                  required
                  min={1}
                  inputMode="numeric"
                  className="input-ltr"
                  value={form.price}
                  aria-invalid={errors.price ? true : undefined}
                  onChange={update("price")}
                  disabled={busy}
                />
              </Field>
              <Field label={ar.sizeLabel} htmlFor="listing-size" hint={ar.sizeHint} error={errors.size_sqm} required>
                <input
                  id="listing-size"
                  type="number"
                  required
                  min={1}
                  inputMode="numeric"
                  className="input-ltr"
                  value={form.size_sqm}
                  aria-invalid={errors.size_sqm ? true : undefined}
                  onChange={update("size_sqm")}
                  disabled={busy}
                />
              </Field>
            </div>
          )}

          {step === 1 && (
            <Field label={ar.summaryLabel} htmlFor="listing-summary" hint={ar.summaryHint} error={errors.summary} required>
              <textarea
                id="listing-summary"
                required
                minLength={10}
                maxLength={2000}
                value={form.summary}
                aria-invalid={errors.summary ? true : undefined}
                onChange={update("summary")}
                disabled={busy}
              />
            </Field>
          )}

          {step === 2 && (
            <>
              <div className="panel-note" style={{ marginBottom: "var(--s4)" }}>
                {ar.privateStepNote}
              </div>
              <div className="form-grid">
                <Field label={ar.pharmacyName} htmlFor="listing-pharmacy" error={errors.pharmacy_name} required>
                  <input
                    id="listing-pharmacy"
                    required
                    maxLength={150}
                    value={form.pharmacy_name}
                    aria-invalid={errors.pharmacy_name ? true : undefined}
                    onChange={update("pharmacy_name")}
                    disabled={busy}
                  />
                </Field>
                <Field label={ar.exactAddress} htmlFor="listing-address" error={errors.exact_address} required>
                  <input
                    id="listing-address"
                    required
                    minLength={5}
                    maxLength={300}
                    value={form.exact_address}
                    aria-invalid={errors.exact_address ? true : undefined}
                    onChange={update("exact_address")}
                    disabled={busy}
                  />
                </Field>
                <Field label={ar.phone} htmlFor="listing-phone" error={errors.phone} required>
                  <input
                    id="listing-phone"
                    required
                    minLength={5}
                    maxLength={30}
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    className="input-ltr"
                    value={form.phone}
                    aria-invalid={errors.phone ? true : undefined}
                    onChange={update("phone")}
                    disabled={busy}
                  />
                </Field>
                <Field label={ar.whatsapp} htmlFor="listing-whatsapp" optional>
                  <input
                    id="listing-whatsapp"
                    maxLength={30}
                    type="tel"
                    inputMode="tel"
                    dir="ltr"
                    className="input-ltr"
                    value={form.whatsapp}
                    onChange={update("whatsapp")}
                    disabled={busy}
                  />
                </Field>
              </div>
            </>
          )}

          <div className="form-actions">
            {step > 0 && (
              <button type="button" className="btn" onClick={back} disabled={busy}>
                {ar.prevStepBtn}
              </button>
            )}
            {step < 2 ? (
              <button type="button" className="btn btn-primary" onClick={next}>
                {ar.nextStepBtn}
              </button>
            ) : (
              <button type="submit" className="btn btn-primary" disabled={busy}>
                {busy ? ar.loading : ar.createListing}
              </button>
            )}
          </div>
        </section>
      </form>

      {step === 2 && (
        <section className="card stack-sm">
          <h2>{ar.reviewTitle}</h2>
          <dl className="kv">
            <dt>{ar.areaLabel}</dt>
            <dd>{form.area || "—"}</dd>
            <dt>{ar.priceLabel}</dt>
            <dd>
              {form.price ? (
                <>
                  <span className="ltr">{Number(form.price).toLocaleString("en-US")}</span> جنيه
                </>
              ) : (
                "—"
              )}
            </dd>
            <dt>{ar.sizeLabel}</dt>
            <dd>{form.size_sqm ? `${form.size_sqm} م²` : "—"}</dd>
            <dt>{ar.summaryLabel}</dt>
            <dd style={{ whiteSpace: "pre-wrap" }}>{form.summary || "—"}</dd>
          </dl>
          <p className="muted small" style={{ margin: 0 }}>
            {ar.reviewCreateNote}
          </p>
        </section>
      )}
    </div>
  );
}
