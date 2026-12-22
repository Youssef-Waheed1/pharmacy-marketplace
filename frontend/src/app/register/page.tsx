"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon } from "@/components/Icons";
import { ErrorState, Field } from "@/components/PageState";
import { api, errorMessage, setToken } from "@/lib/api";
import { ar } from "@/lib/strings";
import type { TokenResponse, UserPublic } from "@/lib/types";

const POINTS = [ar.homeHow1, ar.homeHow2, ar.homeTrust1];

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
    <div className="page">
      <div className="auth">
        <aside className="auth-aside">
          <p className="hero-eyebrow">{ar.brandTagline}</p>
          <h2>{ar.registerAsideTitle}</h2>
          <p>{ar.registerAsideText}</p>
          <ul>
            {POINTS.map((point) => (
              <li key={point}>
                <CheckIcon />
                <span>{point}</span>
              </li>
            ))}
          </ul>
        </aside>
        <div className="auth-main">
          <h1>{ar.registerTitle}</h1>
          {error && <ErrorState message={error} />}
          <form onSubmit={submit}>
            <div className="form-grid">
              <Field label={ar.displayName} htmlFor="reg-name" required>
                <input
                  id="reg-name"
                  autoComplete="name"
                  required
                  value={form.display_name}
                  onChange={update("display_name")}
                  disabled={busy}
                />
              </Field>
              <Field label={ar.email} htmlFor="reg-email" required>
                <input
                  id="reg-email"
                  type="email"
                  autoComplete="email"
                  dir="ltr"
                  className="input-ltr"
                  required
                  value={form.email}
                  onChange={update("email")}
                  disabled={busy}
                />
              </Field>
              <Field label={ar.password} htmlFor="reg-password" hint="8 أحرف على الأقل" required>
                <input
                  id="reg-password"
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
              <Field label={ar.city} htmlFor="reg-city" required>
                <input
                  id="reg-city"
                  autoComplete="address-level2"
                  required
                  value={form.city}
                  onChange={update("city")}
                  disabled={busy}
                />
              </Field>
              <Field label={ar.experienceYears} htmlFor="reg-exp" hint={ar.sizeHint.replace("بالمتر المربع.", "عدد سنوات العمل كصيدلي.")} required>
                <input
                  id="reg-exp"
                  type="number"
                  min={0}
                  max={70}
                  inputMode="numeric"
                  className="input-ltr"
                  required
                  value={form.experience_years}
                  onChange={update("experience_years")}
                  disabled={busy}
                />
              </Field>
              <Field label={ar.phone} htmlFor="reg-phone" optional>
                <input
                  id="reg-phone"
                  type="tel"
                  autoComplete="tel"
                  inputMode="tel"
                  dir="ltr"
                  className="input-ltr"
                  value={form.phone}
                  onChange={update("phone")}
                  disabled={busy}
                />
              </Field>
            </div>
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? ar.loading : ar.register}
            </button>
          </form>
          <p className="auth-switch">
            <Link href="/login">{ar.haveAccount}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
