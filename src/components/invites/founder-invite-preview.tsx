"use client";

import { INVITES_COPY as copy } from "@/components/copy/invites";
import { InlineNotice } from "@/components/kit/inline-notice";
import { FounderInviteView } from "./founder-invite-view";
import type { FounderInviteView as View } from "./invite-types";
import { sampleFounderActions } from "./mock-invites";

export function FounderInvitePreview({ view }: { view: View }) {
  return (
    <div className="flex flex-col gap-4">
      <InlineNotice tone="info">{copy["invite.sample"]}</InlineNotice>
      <FounderInviteView view={view} actions={sampleFounderActions} />
    </div>
  );
}
