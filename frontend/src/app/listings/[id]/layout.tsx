import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "تفاصيل الإعلان | عُهدة",
  description: "صفحة تفاصيل الإعلان على عُهدة.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
