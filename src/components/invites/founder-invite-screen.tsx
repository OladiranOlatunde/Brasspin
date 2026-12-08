"use client";

import { useState } from "react";
import { createFounderActions } from "./founder-invite-api";
import { FounderInviteView } from "./founder-invite-view";
import type { FounderInviteView as View } from "./invite-types";

// The browser half of the founder's invite page: the server's answer plus the three actions that call /api/v1.
export function FounderInviteScreen({ view, offerId }: { view: View; offerId: string }) {
  const [actions] = useState(() => createFounderActions(offerId, window.location.origin));
  return <FounderInviteView view={view} actions={actions} />;
}
