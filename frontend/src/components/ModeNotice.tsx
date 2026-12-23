"use client";

import Link from "next/link";
import { useSession } from "@/lib/useSession";
import { ar } from "@/lib/strings";

export default function ModeNotice({ required }: { required: "buyer" | "seller" }) {
  const session = useSession();
  const { user, accountType, mode, setMode } = session;
  if (!user || user.role === "admin") return null;
  if (accountType === "both") {
    if (mode === required) return null;
    const other = required === "buyer" ? "مشتري" : "بائع";
    return (
      <div className="panel-note panel-note-warn" role="status">
        أنت في وضع {mode === "buyer" ? "المشتري" : "البائع"}. هذا القسم لوضع {other}.
        <button
          type="button"
          className="btn btn-sm btn-primary"
          style={{ marginInlineStart: "var(--s3)" }}
          onClick={() => setMode(required)}
        >
          التبديل إلى وضع {other}
        </button>
      </div>
    );
  }
  if (accountType !== required) {
    return (
      <div className="panel-note panel-note-warn" role="status">
        هذا القسم خاص بحسابات {required === "buyer" ? "المشترين" : "البائعين"}. حسابك مسجل كـ{" "}
        {accountType === "buyer" ? "مشتري" : "بائع"}.
        <Link href="/profile" className="btn btn-sm" style={{ marginInlineStart: "var(--s3)" }}>
          تغيير نوع الحساب
        </Link>
      </div>
    );
  }
  return null;
}
