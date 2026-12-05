import type { ReactNode } from "react";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import type { Deliverable } from "./deliverable-types";
import { TrackingLink } from "./tracking-link";

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-1 border-b border-line py-3 last:border-b-0 sm:flex-row sm:gap-4">
      <dt className="text-label text-ink-muted sm:w-40 sm:shrink-0">{label}</dt>
      <dd className="min-w-0 text-body text-ink">{children}</dd>
    </div>
  );
}

// What the creator owes for one deliverable (PRD US-06): what to show, what to avoid, the disclosure rule and the
// tracking link.
export function DeliverableDetails({ deliverable }: { deliverable: Deliverable }) {
  return (
    <dl>
      <Row label={copy["dv.rule.show"]}>{deliverable.mustShow}</Row>
      <Row label={copy["dv.rule.avoid"]}>{deliverable.mustAvoid}</Row>
      <Row label={copy["dv.rule.disclosure"]}>
        {deliverable.disclosureRequired ? copy["dv.rule.disclosure.yes"] : copy["dv.rule.disclosure.no"]}
      </Row>
      <Row label={copy["dv.rule.link"]}>
        <TrackingLink code={deliverable.trackingCode} />
      </Row>
    </dl>
  );
}
