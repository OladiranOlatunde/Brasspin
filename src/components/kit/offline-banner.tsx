"use client";

import { SHELL_COPY } from "@/components/copy/shell";
import { InlineNotice } from "@/components/kit/inline-notice";
import { useOnline } from "@/components/hooks/use-online";

// A slim, persistent notice while the browser is offline (FES-001 sections 12.5 and 13.7).
export function OfflineBanner() {
  const online = useOnline();
  if (online) return null;
  return <InlineNotice tone="warn">{SHELL_COPY["offline.banner"]}</InlineNotice>;
}
