import type { Metadata } from "next";
import type { ReactNode } from "react";
import { BRAND } from "@/config/brand";
import { geistMono, geistSans, instrumentSerif } from "./fonts";
import "./globals.css";

export const metadata: Metadata = {
  title: BRAND.name,
};

const fontVariables = `${geistSans.variable} ${geistMono.variable} ${instrumentSerif.variable}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={fontVariables}>
      <body className="bg-paper font-sans text-body text-ink">{children}</body>
    </html>
  );
}
