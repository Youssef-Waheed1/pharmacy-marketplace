"use client";

export default function DemoBanner() {
  if (process.env.NEXT_PUBLIC_DEMO_MODE === "false") return null;
  return (
    <div
      role="status"
      style={{
        background: "var(--warn, #f59e0b)",
        color: "#1f2937",
        textAlign: "center",
        padding: "6px 12px",
        fontSize: "13px",
        fontWeight: 600,
      }}
    >
      نسخة تجريبية — البيانات المعروضة للعرض (demo) فقط.
    </div>
  );
}