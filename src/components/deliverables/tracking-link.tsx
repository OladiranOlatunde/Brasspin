"use client";

import { useSyncExternalStore } from "react";
import { DELIVERABLES_COPY as copy } from "@/components/copy/deliverables";
import { CopyButton } from "@/components/kit/copy-button";

const noSubscription = () => () => {};

// The creator's tracking link, shown as its path and copied as the full address (PRD US-07: https://.../try/[code]).
// The server render and the first client render use the path alone, so hydration matches.
export function TrackingLink({ code }: { code: string }) {
  const path = `/try/${code}`;
  const origin = useSyncExternalStore(
    noSubscription,
    () => window.location.origin,
    () => "",
  );
  return (
    <span className="flex flex-wrap items-center gap-3">
      <span className="num text-num break-all">{path}</span>
      <CopyButton text={`${origin}${path}`} label={copy["dv.link.copy"]} copiedLabel={copy["dv.link.copied"]} variant="secondary" />
    </span>
  );
}
