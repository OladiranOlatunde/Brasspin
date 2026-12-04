import { describe, expect, it } from "vitest";
import { OFFER_STATUSES } from "@/server/domain/enums";
import { can } from "@/server/policy/can";

const owner = { id: "owner-1" };
const stranger = { id: "someone-else" };
const offer = (status: (typeof OFFER_STATUSES)[number]) => ({ ownerUserId: owner.id, status });

describe("can: offer:create", () => {
  it("lets any signed-in user start a draft, and nobody else", () => {
    expect(can(owner, "offer:create")).toBe(true);
    expect(can(stranger, "offer:create")).toBe(true);
    expect(can(null, "offer:create")).toBe(false);
  });
});

describe("can: startup:write", () => {
  it("lets any signed-in user write their own profile, and nobody else", () => {
    expect(can(owner, "startup:write")).toBe(true);
    expect(can(stranger, "startup:write")).toBe(true);
    expect(can(null, "startup:write")).toBe(false);
  });
});

describe("can: offer:read (PRD 10.10)", () => {
  it("lets the owner read their offer in every status", () => {
    for (const status of OFFER_STATUSES) expect(can(owner, "offer:read", offer(status))).toBe(true);
  });

  it("lets everyone, visitors included, read a live offer", () => {
    expect(can(null, "offer:read", offer("live"))).toBe(true);
    expect(can(stranger, "offer:read", offer("live"))).toBe(true);
  });

  it("keeps a draft private to its owner", () => {
    expect(can(stranger, "offer:read", offer("draft"))).toBe(false);
    expect(can(null, "offer:read", offer("draft"))).toBe(false);
  });

  it("keeps every status the PRD does not make public owner-only", () => {
    for (const status of OFFER_STATUSES.filter((s) => s !== "live")) {
      expect(can(stranger, "offer:read", offer(status)), status).toBe(false);
      expect(can(null, "offer:read", offer(status)), status).toBe(false);
    }
  });
});

describe("can: offer:publish", () => {
  it("lets only the owner publish, in any status (the state machine decides the rest)", () => {
    for (const status of OFFER_STATUSES) {
      expect(can(owner, "offer:publish", offer(status)), status).toBe(true);
      expect(can(stranger, "offer:publish", offer(status)), status).toBe(false);
      expect(can(null, "offer:publish", offer(status)), status).toBe(false);
    }
  });

  it("denies another user even when the offer is live and they can read it (cross-tenant)", () => {
    expect(can(stranger, "offer:read", offer("live"))).toBe(true);
    expect(can(stranger, "offer:publish", offer("live"))).toBe(false);
  });
});

describe("can: default deny", () => {
  it("denies an unknown action", () => {
    expect(can(owner, "offer:delete" as never, offer("draft") as never)).toBe(false);
  });

  it("denies a resource action when no resource is given", () => {
    expect((can as (u: unknown, a: string) => boolean)(owner, "offer:read")).toBe(false);
    expect((can as (u: unknown, a: string) => boolean)(owner, "offer:publish")).toBe(false);
  });
});
