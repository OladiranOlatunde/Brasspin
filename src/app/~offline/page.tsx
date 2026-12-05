import type { Metadata } from "next";

export const metadata: Metadata = { title: "You're offline" };

export default function OfflinePage() {
  return <main id="main" className="mx-auto flex min-h-screen max-w-xl flex-col justify-center px-6 py-12">
    <h1 className="text-title-1 font-semibold">You’re offline</h1>
    <p className="mt-4 text-ink-muted">We couldn’t load this page. Your drafts are safe on this device.</p>
    <a className="mt-6 w-fit rounded-md bg-ink px-5 py-3 font-medium text-paper" href="/">Try again</a>
  </main>;
}
