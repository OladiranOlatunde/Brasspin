import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { LockIcon } from "@/components/icons/lock-icon";

// Locked on: the disclosure line cannot be turned off (FES-001 section 15.3, Section 8).
export function DisclosureSection() {
  return (
    <p className="flex items-start gap-2 text-body text-ink">
      <span className="mt-1 shrink-0 text-ink-muted">
        <LockIcon size={20} />
      </span>
      {copy["ob.disclosure"]}
    </p>
  );
}
