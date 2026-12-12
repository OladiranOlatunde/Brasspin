import { useId } from "react";
import { OFFER_BUILDER_COPY as copy } from "@/components/copy/offer-builder";
import { fillCopy } from "@/components/copy/fill-copy";
import { cn } from "@/components/cn";

type ProgressRailProps = {
  segments: readonly boolean[];
};

// One segment per required field; a segment fills when its field is valid (FES-001 section 15.2).
export function ProgressRail({ segments }: ProgressRailProps) {
  const ready = segments.filter(Boolean).length;
  const labelId = useId();
  const label = fillCopy(copy["ob.rail.label"], { n: ready });
  return (
    <div className="flex flex-col gap-2">
      <div
        role="progressbar"
        aria-labelledby={labelId}
        aria-valuemin={0}
        aria-valuemax={segments.length}
        aria-valuenow={ready}
        aria-valuetext={label}
        className="flex gap-1"
      >
        {segments.map((filled, index) => (
          <span key={index} className={cn("h-1 flex-1 rounded-full", filled ? "bg-ink" : "bg-line")} />
        ))}
      </div>
      <p id={labelId} className="num text-caption text-ink-muted">{label}</p>
    </div>
  );
}
