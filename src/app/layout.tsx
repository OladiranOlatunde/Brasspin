import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { SHELL_COPY } from "@/components/copy/shell";
import { APP_THEME_COLORS, BRAND } from "@/config/brand";
import { RegisterServiceWorker } from "@/components/pwa/register-service-worker";
import { geistMono, geistSans, instrumentSerif } from "./fonts";
import "./globals.css";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: BRAND.name, template: `%s · ${BRAND.name}` },
  manifest: "/manifest.webmanifest",
  appleWebApp: { capable: true, title: BRAND.name, statusBarStyle: "default" },
  icons: { apple: "/icons/apple-touch-icon.png" },
};

export const viewport: Viewport = {
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: APP_THEME_COLORS.light },
    { media: "(prefers-color-scheme: dark)", color: APP_THEME_COLORS.dark },
  ],
};

const fontVariables = `${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="bg-paper font-sans text-body text-ink">
        <RegisterServiceWorker />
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
