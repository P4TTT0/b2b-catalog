import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Instrument_Sans } from "next/font/google";

import {
  OPEN_GRAPH,
  SITE_DESCRIPTION,
  SITE_NAME,
  siteUrl,
} from "@/catalog/seo";

import "./globals.css";

// Self-hosted at build time: no request to Google per visit.
const instrumentSans = Instrument_Sans({
  weight: ["400", "700"],
  subsets: ["latin"],
  display: "swap",
  variable: "--font-instrument-sans",
});

const url = siteUrl();

export const metadata: Metadata = {
  // Resolves the relative canonicals and Open Graph images of every page.
  metadataBase: url ? new URL(url) : undefined,
  title: { default: SITE_NAME, template: `%s | ${SITE_NAME}` },
  description: SITE_DESCRIPTION,
  openGraph: OPEN_GRAPH,
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    // scroll-pt: the store header's height plus a small gap, so snapped sections, anchors and focused elements stay clear of it.
    // --notice-height is the account strip inside the header, set by NoticeStrip while it shows.
    // Harmless in /admin, which has no sticky header and no anchors, so it stays on <html>.
    <html
      lang="es-AR"
      className={`${instrumentSans.variable} scroll-pt-[calc(var(--mobile-header-height)+0.375rem+var(--notice-height,0px))] lg:scroll-pt-[calc(5.5rem+var(--notice-height,0px))]`}
    >
      <body className="flex min-h-dvh flex-col">{children}</body>
    </html>
  );
}
