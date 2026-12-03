import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SHELL_COPY } from "@/components/copy/shell";
import { BRAND } from "@/config/brand";
import { geistMono, geistSans, instrumentSerif } from "./fonts";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: BRAND.name, template: `%s · ${BRAND.name}` },
};

export const viewport: Viewport = {
  viewportFit: "cover",
};

const fontVariables = `${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="bg-paper font-sans text-body text-ink">
        <a
          href="#main"
          className="sr-only underline focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-20 focus:rounded-lg focus:bg-surface focus:px-4 focus:py-2 focus:text-label focus:text-ink"
        >
          {SHELL_COPY["nav.skip"]}
        </a>
        {children}
      </body>
    </html>
  );
}
