import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "إنشاء حساب | عُهدة",
  description: "صفحة إنشاء حساب على عُهدة.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
