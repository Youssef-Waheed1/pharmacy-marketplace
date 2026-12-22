"use client";

import { useState } from "react";
import type { ChangeEvent } from "react";
import {
  ErrorState,
  LoadingState,
  Notice,
  StatusBadge,
} from "@/components/PageState";
import { api, errorMessage } from "@/lib/api";
import { formatDate } from "@/lib/format";
import { verificationStatusLabels } from "@/lib/labels";
import { ar } from "@/lib/strings";
import type { VerificationKind, VerificationPublic } from "@/lib/types";
import { useSession } from "@/lib/useSession";

const KINDS: Array<{ kind: VerificationKind; title: string }> = [
  { kind: "seller", title: ar.sellerProofTitle },
  { kind: "buyer", title: ar.buyerProofTitle },
];

function VerificationCard({
  kind,
  title,
  current,
  onUploaded,
}: {
  kind: VerificationKind;
  title: string;
  current: VerificationPublic | null;
  onUploaded: () => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const canUpload =
    !current || current.status === "rejected" || current.status === "revoked";

  async function submit() {
    if (!file) {
      setError("اختر ملفًا أولًا.");
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError(ar.fileTooBig);
      return;
    }
    setBusy(true);
    setError(null);
    setNotice(null);
    try {
      const formData = new FormData();
      formData.append("file", file);
      await api<VerificationPublic>(`/verifications/${kind}/upload`, {
        method: "POST",
        formData,
      });
      setFile(null);
      setNotice(ar.verificationUploaded);
      await onUploaded();
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setBusy(false);
    }
  }

  function onFileChange(event: ChangeEvent<HTMLInputElement>) {
    setFile(event.target.files?.[0] ?? null);
  }

  return (
    <section className="card stack">
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h2>{title}</h2>
        {current ? (
          <StatusBadge
            label={verificationStatusLabels[current.status]}
            accent={current.status === "verified"}
          />
        ) : (
          <StatusBadge label={ar.verificationNotSent} />
        )}
      </div>

      {current && (
        <dl className="kv">
          <dt>الحالة</dt>
          <dd>{verificationStatusLabels[current.status]}</dd>
          <dt>آخر تحديث</dt>
          <dd>{formatDate(current.updated_at)}</dd>
          {current.reviewed_at && (
            <>
              <dt>تاريخ المراجعة</dt>
              <dd>{formatDate(current.reviewed_at)}</dd>
            </>
          )}
          {current.note && (
            <>
              <dt>{ar.verificationNote}</dt>
              <dd>{current.note}</dd>
            </>
          )}
        </dl>
      )}

      {notice && <Notice>{notice}</Notice>}
      {error && <ErrorState message={error} />}

      {canUpload ? (
        <div className="stack">
          <div className="field">
            <label htmlFor={`proof-${kind}`}>{ar.chooseFile}</label>
            <input
              id={`proof-${kind}`}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={onFileChange}
              disabled={busy}
            />
            <span className="muted small">
              {file ? `${file.name} — ${(file.size / 1024).toFixed(1)} كيلوبايت` : ar.proofFileHint}
            </span>
          </div>
          <button
            type="button"
            className="btn btn-primary"
            onClick={submit}
            disabled={busy}
          >
            {busy ? ar.loading : ar.uploadProof}
          </button>
        </div>
      ) : (
        <p className="muted small">
          {current?.status === "pending"
            ? "انتظر مراجعة الإدارة. يمكنك الرفع مرة أخرى بعد الرفض أو الإلغاء."
            : "حسابك موثق. لا تحتاج إلى رفع ملف جديد."}
        </p>
      )}
    </section>
  );
}

export default function VerificationPage() {
  const session = useSession({ requireAuth: true });
  const { loading, user, verifications, refresh } = session;

  if (loading) {
    return (
      <div className="page">
        <LoadingState />
      </div>
    );
  }
  if (!user) {
    return (
      <div className="page">
        <ErrorState message={ar.loginRequired} />
      </div>
    );
  }

  return (
    <div className="page stack">
      <h1>{ar.verificationTitle}</h1>
      <p className="muted">{ar.verificationSubtitle}</p>
      {KINDS.map(({ kind, title }) => (
        <VerificationCard
          key={kind}
          kind={kind}
          title={title}
          current={verifications.find((item) => item.kind === kind) ?? null}
          onUploaded={refresh}
        />
      ))}
    </div>
  );
}
