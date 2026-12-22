"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CheckIcon } from "@/components/Icons";
import { ErrorState, Field } from "@/components/PageState";
import { api, errorMessage, setToken } from "@/lib/api";
import { ar } from "@/lib/strings";
import type { TokenResponse } from "@/lib/types";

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
          <span className="hero-pill" style={{ alignSelf: "flex-start" }}>
            <span className="pulse-dot" aria-hidden="true" />
            {ar.brandTagline}
          </span>
          <h2>{ar.loginAsideTitle}</h2>
          <p>{ar.loginAsideText}</p>
          <ul>
            <li>
              <CheckIcon />
              {ar.heroPoint1}
            </li>
            <li>
              <CheckIcon />
              {ar.heroPoint2}
            </li>
            <li>
              <CheckIcon />
              {ar.heroPoint3}
            </li>
          </ul>
        </aside>
        <div className="auth-main">
          <h1>{ar.loginTitle}</h1>
          {error && <ErrorState message={error} />}
          <form onSubmit={submit}>
            <Field label={ar.email}>
              <input
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={busy}
              />
            </Field>
            <Field label={ar.password}>
              <input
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
          <p className="small" style={{ marginTop: 14, marginBottom: 0 }}>
            <Link href="/register">{ar.noAccount}</Link>
          </p>
        </div>
      </div>
    </div>
  );
}
