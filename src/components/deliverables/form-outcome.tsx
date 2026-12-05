import Link from "next/link";
import type { ReactNode } from "react";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { buttonStyles } from "@/components/ui/button-styles";

// The screen that replaces a deliverable form once it has gone: a heading that takes focus, a line, and the way back.
export function DoneView({ title, body, backHref, extra }: { title: string; body: string; backHref: string; extra?: ReactNode }) {
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 id="dv-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
        {title}
      </h1>
      <p className="max-w-prose text-body-lg text-ink-soft">{body}</p>
      {extra}
      <Link href={backHref} className={buttonStyles()}>
        {copy["dv.back"]}
      </Link>
    </div>
  );
}

// The deliverable moved on (for example the deal was cancelled) while the creator was working: nothing was sent.
export function LockedView({ backHref }: { backHref: string }) {
  return (
    <div role="alert" className="flex flex-col items-start gap-4">
      <h1 id="dv-heading" tabIndex={-1} className="text-title-1 font-semibold text-ink">
        {copy["dv.locked.title"]}
      </h1>
      <p className="max-w-prose text-body-lg text-ink-soft">{copy["dv.locked.body"]}</p>
      <Link href={backHref} className={buttonStyles()}>
        {copy["dv.back"]}
      </Link>
    </div>
  );
}
