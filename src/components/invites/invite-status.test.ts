import { describe, expect, it } from "vitest";
import { INVITE_STATUSES } from "@/server/domain/enums";
import { atSendLimit, canResend, canRevoke, statusLabel } from "./invite-status";
import type { FounderInvite } from "./invite-types";

const invite = (over: Partial<FounderInvite>): FounderInvite => ({
  inviteId: "i",
  status: "pending",
  inviteeEmail: "a@example.com",
  expiresAt: "2026-12-14T09:00:00.000Z",
  sendCount: 1,
  maxSends: 3,
  createdAt: "2026-12-07T09:00:00.000Z",
  ...over,
});

describe("invite status rules", () => {
  it("has a label for every status the server can return", () => {
    for (const status of INVITE_STATUSES) expect(statusLabel(status).length).toBeGreaterThan(0);
  });

  it("only a pending invite can be sent again or cancelled", () => {
    for (const status of INVITE_STATUSES.filter((s) => s !== "pending")) {
      expect(canResend(invite({ status }))).toBe(false);
      expect(canRevoke(invite({ status }))).toBe(false);
    }
    expect(canResend(invite({}))).toBe(true);
    expect(canRevoke(invite({}))).toBe(true);
  });

  it("stops offering a resend at the send limit, and says so", () => {
    expect(canResend(invite({ sendCount: 3 }))).toBe(false);
    expect(atSendLimit(invite({ sendCount: 3 }))).toBe(true);
    expect(atSendLimit(invite({ sendCount: 2 }))).toBe(false);
  });
});
