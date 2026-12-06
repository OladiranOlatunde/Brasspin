import Link from "next/link";
import type { ReactNode } from "react";
import { isFeatureEnabled } from "@/config/feature-flags";
import { MARKETING_COPY } from "@/components/copy/marketing";
import { Wordmark } from "@/components/shell/wordmark";
import { buttonStyles } from "@/components/ui/button-styles";

// Reads BOARD_ENABLED per request.
export const dynamic = "force-dynamic";

export default function MarketingLayout({ children }: { children: ReactNode }) {
  return (
    <>
      <header className="mx-auto flex w-full max-w-marketing items-center justify-between px-4 py-2 md:px-6 lg:px-8">
        <Wordmark />
        {isFeatureEnabled("board") ? (
          <Link href="/offers" className={buttonStyles({ variant: "ghost" })}>
            {MARKETING_COPY["land.cta.creator"]}
          </Link>
        ) : null}
      </header>
      <main id="main">{children}</main>
      <footer className="border-t border-line">
        <div className="mx-auto flex w-full max-w-marketing flex-col gap-2 px-4 py-8 md:px-6 lg:px-8">
          <Wordmark />
          <p className="text-caption text-ink-muted">{MARKETING_COPY["land.microcopy"]}</p>
        </div>
      </footer>
    </>
  );
}
