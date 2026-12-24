import type { Metadata } from "next";
import type { ReactNode } from "react";
import { IBM_Plex_Sans_Arabic } from "next/font/google";
import DemoBanner from "@/components/DemoBanner";
import Footer from "@/components/Footer";
import Header from "@/components/Header";
import ToastHost from "@/components/Toast";
import { ar } from "@/lib/strings";
import "./globals.css";

const arabic = IBM_Plex_Sans_Arabic({
  subsets: ["arabic", "latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-arabic",
  display: "swap",
});

export const metadata: Metadata = {
  title: ar.appName,
  description: ar.appDescription,
  openGraph: {
    title: ar.appName,
    description: ar.appDescription,
    images: [{ url: "/og.png", width: 1200, height: 630, alt: ar.appName }],
    locale: "ar_EG",
    type: "website",
  },
  twitter: { card: "summary_large_image", title: ar.appName, description: ar.appDescription, images: ["/og.png"] },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // suppressHydrationWarning: the head script below (and browser extensions) add
    // attributes to <html> before React hydrates; that is expected, not a bug.
    <html lang="ar" dir="rtl" className={arabic.variable} suppressHydrationWarning>
      <head>
        {/* The landing hero sequence plays once per tab: later visits show its final state. */}
        <script
          dangerouslySetInnerHTML={{
            __html:
              "try{if(sessionStorage.getItem('pm_hero_seq'))document.documentElement.setAttribute('data-hero-seq','done')}catch(e){}",
          }}
        />
      </head>
      <body>
        <DemoBanner />
        <Header />
        <main>{children}</main>
        <Footer />
        <ToastHost />
      </body>
    </html>
  );
}
