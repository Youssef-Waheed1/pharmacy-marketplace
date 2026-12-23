"use client";

import { useState } from "react";
import type { ChangeEvent } from "react";
import { ErrorState, Field, LoadingState, Notice, PageHeader, StatusBadge } from "@/components/PageState";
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

function statusTone(status: VerificationPublic["status"]) {
  if (status === "verified") return "verified" as const;
  if (status === "pending") return "warn" as const;
  return "danger" as const;
}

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

  const canUpload = !current || current.status === "rejected" || current.status === "revoked";
  const inputId = `proof-${kind}`;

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
    if (error) setError(null);
  }

  let stateNote = "";
  if (current?.status === "pending") stateNote = ar.verificationPendingNote;
  else if (current?.status === "verified") stateNote = ar.verificationDoneNote;
  else if (current?.status === "rejected") stateNote = ar.verificationRejectedNote;
  else if (current?.status === "revoked") stateNote = ar.verificationRevokedNote;

  return (
    <section className="card stack-sm">
      <div className="card-head">
        <h2>{title}</h2>
        {current ? (
          <StatusBadge label={verificationStatusLabels[current.status]} tone={statusTone(current.status)} />
        ) : (
          <StatusBadge label={ar.verificationNotSent} />
        )}
      </div>

      {current && (
        <>
          <dl className="kv">
            <dt>{ar.verificationUpdated}</dt>
            <dd>{formatDate(current.updated_at)}</dd>
            {current.reviewed_at && (
              <>
                <dt>{ar.verificationReviewed}</dt>
                <dd>{formatDate(current.reviewed_at)}</dd>
              </>
            )}
            {current.note && (
              <>
                <dt>{ar.proofReviewNote}</dt>
                <dd>{current.note}</dd>
              </>
            )}
          </dl>
          {stateNote && (
            <p className={current.status === "rejected" || current.status === "revoked" ? "panel-note panel-note-danger" : "panel-note"} style={{ margin: 0 }}>
              {stateNote}
            </p>
          )}
        </>
      )}

      {notice && <Notice>{notice}</Notice>}
      {error && <ErrorState message={error} />}

      {canUpload && (
        <form
          className="stack-sm"
          onSubmit={(event) => {
            event.preventDefault();
            void submit();
          }}
        >
          <Field
            label={ar.chooseFile}
            htmlFor={inputId}
            hint={file ? `${file.name} — ${(file.size / 1024).toFixed(1)} كيلوبايت` : ar.proofFileHint}
            error={error && !file ? error : null}
            required
          >
            <input
              id={inputId}
              type="file"
              accept="application/pdf,image/jpeg,image/png"
              onChange={onFileChange}
              disabled={busy}
              aria-invalid={error && !file ? true : undefined}
            />
          </Field>
          <div>
            <button type="submit" className="btn btn-primary" disabled={busy}>
              {busy ? ar.loading : ar.uploadProof}
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

export default function VerificationPage() {
  const session = useSession({ requireAuth: true });
  const { loading, user, verifications, refresh, accountType } = session;

  const allowedKinds =
    accountType === "buyer"
      ? (["buyer"] as const)
      : accountType === "seller"
        ? (["seller"] as const)
        : (["buyer", "seller"] as const);

  const KINDS = allowedKinds.map((kind) => ({
    kind,
    title: kind === "buyer" ? ar.buyerProofTitle : ar.sellerProofTitle,
  }));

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
      <PageHeader title={ar.verificationTitle} subtitle={ar.verificationLead} />
      <div className="panel-note">{ar.verificationSubtitle}</div>
      <div className="grid-2">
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
    </div>
  );
}
