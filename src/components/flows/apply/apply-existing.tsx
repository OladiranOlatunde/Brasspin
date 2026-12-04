import Link from "next/link";
import { APPLY_COPY as copy } from "@/components/copy/apply";
import { fillCopy } from "@/components/copy/fill-copy";
import { Card } from "@/components/kit/card";
import { CardTitle } from "@/components/kit/card-title";
import { formatDay } from "@/components/offers/format-day";
import { buttonStyles } from "@/components/ui/button-styles";
import type { ExistingApplication } from "./mock-applications";

type ApplyExistingProps = {
  startupName: string;
  existing: ExistingApplication;
};

// A second application is never created: the creator sees the one they already sent (PRD US-04, duplicate scenario).
export function ApplyExisting({ startupName, existing }: ApplyExistingProps) {
  return (
    <div className="flex flex-col items-start gap-6">
      <header className="flex flex-col gap-2">
        <h1 id="apply-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
          {copy["ap.dup.title"]}
        </h1>
        <p className="max-w-prose text-body-lg text-ink-soft">{fillCopy(copy["ap.dup.body"], { startup: startupName })}</p>
      </header>
      <Card className="w-full">
        <CardTitle as="h2">{copy["ap.dup.angle"]}</CardTitle>
        <p className="mt-2 max-w-prose whitespace-pre-line text-body text-ink">{existing.angle}</p>
        <p className="mt-3 text-caption text-ink-muted">
          {fillCopy(copy["ap.dup.sent"], { date: formatDay(existing.sentOn) })}
        </p>
      </Card>
      <Link href="/creator/deals" className={buttonStyles()}>
        {copy["ap.sent.view"]}
      </Link>
    </div>
  );
}
