"use client";

import { useState } from "react";
import { AcceptView } from "./accept-view";
import { createInviteActions } from "./invite-api";
import type { AcceptView as View } from "./invite-types";

// The browser half of /invite/[token]: the server's answer plus the two actions that talk to /api/v1/invites.
export function InviteScreen({ view, token }: { view: View; token: string }) {
  const [actions] = useState(() => createInviteActions(token));
  return <AcceptView view={view} actions={actions} />;
}
