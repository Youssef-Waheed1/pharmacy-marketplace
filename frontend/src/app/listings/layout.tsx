import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "الإعلانات | عُهدة",
  description: "صفحة الإعلانات على عُهدة.",
};

export default function Layout({ children }: { children: ReactNode }) {
  return children;
}
