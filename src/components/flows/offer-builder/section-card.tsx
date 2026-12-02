import type { ReactNode } from "react";
import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { CheckCircleIcon } from "@/components/icons/check-circle-icon";
import type { SectionStatus } from "./offer-validation";

type SectionCardProps = {
  id: string;
  title: string;
  status: SectionStatus;
  summary: string;
  open: boolean;
  onToggle: () => void;
  children: ReactNode;
};

// One section of the guided stack: a real section with a heading and aria-expanded (FES-001 sections 15.2 and 15.8).
// "Done" is shown in ink: green is reserved for confirmed money and verified evidence (DR-26).
export function SectionCard({ id, title, status, summary, open, onToggle, children }: SectionCardProps) {
  return (
    <section aria-labelledby={`${id}-title`} className="rounded-xl border border-line bg-surface">
      <h2 id={`${id}-title`} className="text-title-3 font-semibold text-ink">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={`${id}-body`}
          onClick={onToggle}
          className="flex min-h-14 w-full items-center justify-between gap-3 px-4 py-2 text-left"
        >
          <span>{title}</span>
          <span className="flex items-center gap-1 text-caption font-normal text-ink-muted">
            {status === "done" ? <CheckCircleIcon size={16} /> : null}
            {copy[`ob.status.${status}`]}
          </span>
        </button>
      </h2>
      {!open && summary ? <p className="truncate px-4 pb-3 text-caption text-ink-muted">{summary}</p> : null}
      <div id={`${id}-body`} hidden={!open} className="px-4 pb-4">
        {children}
      </div>
    </section>
  );
}
