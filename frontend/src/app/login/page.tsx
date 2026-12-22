"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon } from "@/components/Icons";
import { ErrorState, Field } from "@/components/PageState";
import { api, errorMessage, setToken } from "@/lib/api";
import { ar } from "@/lib/strings";
import type { TokenResponse } from "@/lib/types";

const POINTS = [ar.heroPoint1, ar.heroPoint2, ar.heroPoint3];

export default function LoginPage() {
  const router = useRouter();
  const [next, setNext] = useState("/");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const value = new URLSearchParams(window.location.search).get("next");
    if (value && value.startsWith("/")) setNext(value);
  }, []);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const data = await api<TokenResponse>("/auth/login", {
        method: "POST",
        auth: false,
        body: { email, password },
      });
      setToken(data.access_token);
      router.replace(next);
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
          <h2>{ar.loginAsideTitle}</h2>
          <p>{ar.loginAsideText}</p>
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
          <h1>{ar.loginTitle}</h1>
          {error && <ErrorState message={error} />}
          <form onSubmit={submit} noValidate={false}>
            <Field label={ar.email} htmlFor="login-email" required>
              <input
                id="login-email"
                type="email"
                autoComplete="email"
                required
                dir="ltr"
                className="input-ltr"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
              />
            </Field>
            <Field label={ar.password} htmlFor="login-password" required>
              <input
                id="login-password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={busy}
              />
            </Field>
            <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
              {busy ? ar.loading : ar.login}
            </button>
          </form>
          <p className="auth-switch">
            <Link href="/register">{ar.noAccount}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
