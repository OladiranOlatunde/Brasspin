import { INVITES_COPY as copy } from "@/components/copy/invites";
import type { FounderInvite, InviteStatus } from "./invite-types";

export function statusLabel(status: InviteStatus): string {
  return copy[`founder.invites.status.${status}`];
}

// Resend is offered while the invite is open and has sends left. The server decides again.
export function canResend(invite: FounderInvite): boolean {
  return invite.status === "pending" && invite.sendCount < invite.maxSends;
}

export function canRevoke(invite: FounderInvite): boolean {
  return invite.status === "pending";
}

export function atSendLimit(invite: FounderInvite): boolean {
  return invite.status === "pending" && invite.sendCount >= invite.maxSends;
}
