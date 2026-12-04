import Link from "next/link";
import type { ReactNode } from "react";
import { MARKETING_COPY } from "@/components/copy/marketing";
import { OfflineBanner } from "@/components/kit/offline-banner";
import { Wordmark } from "@/components/shell/wordmark";
import { buttonStyles } from "@/components/ui/button-styles";

// Public pages need no account (FES-001 section 14.5, C-0).
export default function PublicLayout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-dvh bg-paper">
      <header className="mx-auto flex w-full max-w-list items-center justify-between px-4 py-2 md:px-6 lg:px-8">
        <Wordmark />
        <Link href="/founder/offers/new" className={buttonStyles({ variant: "ghost" })}>
          {MARKETING_COPY["land.cta.founder"]}
        </Link>
      </header>
      <main id="main" className="mx-auto flex w-full max-w-list flex-col gap-6 px-4 py-6 md:px-6 lg:px-8">
        <OfflineBanner />
        {children}
      </main>
    </div>
  );
}
