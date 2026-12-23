import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "تسجيل الدخول | عُهدة",
  description: "صفحة تسجيل الدخول على عُهدة.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
