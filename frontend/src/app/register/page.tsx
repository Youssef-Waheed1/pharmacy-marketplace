"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ErrorState, Field } from "@/components/PageState";
import { api, errorMessage, setToken } from "@/lib/api";
import { ar } from "@/lib/strings";
import type { TokenResponse, UserPublic } from "@/lib/types";

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    email: "",
    password: "",
    display_name: "",
    city: "",
    experience_years: "0",
    phone: "",
  });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update(field: keyof typeof form) {
    return (event: React.ChangeEvent<HTMLInputElement>) =>
      setForm((prev) => ({ ...prev, [field]: event.target.value }));
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const payload = {
        email: form.email,
        password: form.password,
        display_name: form.display_name,
        city: form.city,
        experience_years: Number(form.experience_years) || 0,
        ...(form.phone.trim() ? { phone: form.phone.trim() } : {}),
      };
      await api<UserPublic>("/auth/register", {
        method: "POST",
        auth: false,
        body: payload,
      });
      const token = await api<TokenResponse>("/auth/login", {
        method: "POST",
        auth: false,
        body: { email: form.email, password: form.password },
      });
      setToken(token.access_token);
      router.replace("/verification");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="page stack" style={{ maxWidth: 560 }}>
      <h1>{ar.registerTitle}</h1>
      {error && <ErrorState message={error} />}
      <form className="card" onSubmit={submit}>
        <Field label={ar.displayName}>
          <input required value={form.display_name} onChange={update("display_name")} disabled={busy} />
        </Field>
        <Field label={ar.email}>
          <input type="email" required value={form.email} onChange={update("email")} disabled={busy} />
        </Field>
        <Field label={ar.password} hint="8 أحرف على الأقل">
          <input
            type="password"
            required
            minLength={8}
            maxLength={72}
            autoComplete="new-password"
            value={form.password}
            onChange={update("password")}
            disabled={busy}
          />
        </Field>
        <Field label={ar.city}>
          <input required value={form.city} onChange={update("city")} disabled={busy} />
        </Field>
        <Field label={ar.experienceYears}>
          <input
            type="number"
            min={0}
            max={70}
            required
            value={form.experience_years}
            onChange={update("experience_years")}
            disabled={busy}
          />
        </Field>
        <Field label={ar.phoneOptional}>
          <input type="tel" value={form.phone} onChange={update("phone")} disabled={busy} />
        </Field>
        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? ar.loading : ar.register}
        </button>
      </form>
      <Link href="/login">{ar.haveAccount}</Link>
    </div>
  );
}
