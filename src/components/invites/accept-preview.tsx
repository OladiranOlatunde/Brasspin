"use client";

import { INVITES_COPY as copy } from "@/components/copy/invites";
import { InlineNotice } from "@/components/kit/inline-notice";
import { AcceptView } from "./accept-view";
import type { AcceptView as View } from "./invite-types";
import { sampleAcceptActions } from "./mock-invites";

export function AcceptPreview({ view }: { view: View }) {
  return (
    <div className="flex flex-col gap-4">
      <InlineNotice tone="info">{copy["invite.sample"]}</InlineNotice>
      <AcceptView view={view} actions={sampleAcceptActions} />
    </div>
  );
}
