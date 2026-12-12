import Link from "next/link";
import { APPLY_COPY as copy } from "@/components/copy/apply";
import { fillCopy } from "@/components/copy/fill-copy";
import { buttonStyles } from "@/components/ui/button-styles";
import { APPLY_LIMITS } from "./apply-limits";

// FES-001 section 14.5 C-4. It says what happens next and when; the platform behaviour it promises is the 7-day auto-close.
export function ApplySent({ startupName, boardOpen }: { startupName: string; boardOpen: boolean }) {
  return (
    <div className="flex flex-col items-start gap-6">
      <div className="flex flex-col gap-2">
        <h1 id="apply-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
          {copy["cr.sent.title"]}
        </h1>
        <p className="max-w-prose text-body-lg text-ink-soft">
          {fillCopy(copy["cr.sent.body"], { startup: startupName, days: APPLY_LIMITS.AUTO_CLOSE_DAYS })}
        </p>
      </div>
      {boardOpen ? (
        <section aria-labelledby="apply-next" className="flex flex-col gap-1">
          <h2 id="apply-next" className="text-label text-ink-muted">
            {copy["cr.sent.next.title"]}
          </h2>
          <Link href="/offers" className="inline-flex min-h-11 items-center text-body text-brand underline underline-offset-2">
            {copy["cr.sent.next3"]}
          </Link>
        </section>
      ) : null}
      <Link href="/creator/deals" className={buttonStyles()}>
        {copy["ap.sent.view"]}
      </Link>
    </div>
  );
}
