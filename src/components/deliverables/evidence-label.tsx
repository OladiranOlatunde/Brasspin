import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { fillCopy } from "@/components/copy/fill-copy";
import { InfoIcon } from "@/components/icons/info-icon";
import { StatusIcon } from "@/components/status/status-icon";
import { STATUS_TONES } from "@/components/status/status-tones";
import { formatDay } from "@/components/offers/format-day";

type EvidenceLabelProps =
  | { kind: "live"; checkedOn: string }
  | { kind: "not_live"; checkedOn: string }
  | { kind: "pending" }
  | { kind: "unchecked" }
  | { kind: "reported" };

// Every fact says where it came from (PRD 9.3.1). "Live on YouTube" is a status (icon, label, colour) and only ever
// belongs to a YouTube post with a live-check verdict; it never says anything about views. Anything else is plain
// "Reported by creator", because it is the creator's own word.
export function EvidenceLabel(props: EvidenceLabelProps) {
  if (props.kind === "live") {
    // Not StatusBadge: its chip rule caps labels at three words and this one carries a date (FES-001 9.3).
    const spec = STATUS_TONES.verified;
    return (
      <span className={`inline-flex min-h-6 items-center gap-1 rounded-full px-2 text-micro ${spec.chipClass}`}>
        <StatusIcon name={spec.icon} size={16} />
        {fillCopy(copy["dv.ev.label.live"], { date: formatDay(props.checkedOn) })}
      </span>
    );
  }
  if (props.kind === "not_live") {
    const spec = STATUS_TONES.disputed;
    return (
      <span className={`inline-flex min-h-6 items-center gap-1 rounded-full px-2 text-micro ${spec.chipClass}`}>
        <StatusIcon name={spec.icon} size={16} />
        {fillCopy(copy["dv.ev.label.not_live"], { date: formatDay(props.checkedOn) })}
      </span>
    );
  }
  if (props.kind === "pending") {
    const spec = STATUS_TONES.provisional;
    return (
      <span className={`inline-flex min-h-6 items-center gap-1 rounded-full px-2 text-micro ${spec.chipClass}`}>
        <StatusIcon name={spec.icon} size={16} />
        {copy["dv.ev.label.pending"]}
      </span>
    );
  }
  // A check that could not answer is not a verdict, so it takes no status colour.
  return (
    <span className="inline-flex min-h-6 items-center gap-1 rounded-full bg-sunken px-2 text-micro text-ink-soft">
      <InfoIcon size={16} />
      {props.kind === "unchecked" ? copy["dv.ev.label.unchecked"] : copy["dv.ev.label.reported"]}
    </span>
  );
}
