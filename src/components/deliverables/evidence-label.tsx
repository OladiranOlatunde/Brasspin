import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { InfoIcon } from "@/components/icons/info-icon";
import { StatusBadge } from "@/components/kit/status-badge";

// Every number says where it came from (PRD 9.3.1). Verified is a status (icon, label, colour); creator-reported is
// plain, because it is the creator's own number and is never shown as verified.
export function EvidenceLabel({ kind }: { kind: "verified" | "reported" }) {
  if (kind === "verified") return <StatusBadge tone="verified" label={copy["dv.ev.label.verified"]} />;
  return (
    <span className="inline-flex min-h-6 items-center gap-1 rounded-full bg-sunken px-2 text-micro text-ink-soft">
      <InfoIcon size={16} />
      {copy["dv.ev.label.reported"]}
    </span>
  );
}
