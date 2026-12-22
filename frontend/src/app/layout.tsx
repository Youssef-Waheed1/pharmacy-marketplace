import type { Metadata } from "next";
import type { ReactNode } from "react";
import Header from "@/components/Header";
import { ar } from "@/lib/strings";
import "./globals.css";

export const metadata: Metadata = {
  title: ar.appName,
  description: ar.appDescription,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="ar" dir="rtl">
      <body>
        <Header />
        <main>{children}</main>
      </body>
    </html>
  );
}
