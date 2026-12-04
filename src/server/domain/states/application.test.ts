import { describe, expect, it } from "vitest";
import { APPLICATION_STATUSES } from "@/server/domain/enums";
import { applicationMachine, transitionApplication } from "@/server/domain/states/application";
import { describeMachine, type Expected } from "@/server/domain/states/matrix.test-utils";

// Transcribed from PRD 10.5.2. Not read from the machine.
const EXPECTED: Expected[] = [
  { event: "accept", from: ["submitted"], to: "accepted", actors: ["founder"], guards: [] },
  { event: "decline", from: ["submitted"], to: "declined", actors: ["founder"], guards: [] },
  { event: "withdraw", from: ["submitted"], to: "withdrawn", actors: ["creator"], guards: [] },
  { event: "auto_close", from: ["submitted"], to: "auto_closed", actors: ["tick"], guards: ["founderInactivityLimitElapsed"] },
];

describeMachine(applicationMachine, EXPECTED, ["accepted", "declined", "withdrawn", "auto_closed"]);

describe("application transitions through the public function", () => {
  it("lets only the founder accept or decline, and only the creator withdraw", () => {
    expect(transitionApplication("submitted", "accept", "creator")).toMatchObject({ ok: false, reason: "actor_not_allowed" });
    expect(transitionApplication("submitted", "decline", "creator")).toMatchObject({ ok: false, reason: "actor_not_allowed" });
    expect(transitionApplication("submitted", "withdraw", "founder")).toMatchObject({ ok: false, reason: "actor_not_allowed" });
  });

  it("auto-closes only after the founder inactivity limit", () => {
    expect(transitionApplication("submitted", "auto_close", "tick")).toMatchObject({ ok: false, reason: "guard_failed" });
    expect(
      transitionApplication("submitted", "auto_close", "tick", { founderInactivityLimitElapsed: true }),
    ).toMatchObject({ ok: true, to: "auto_closed" });
  });

  it("never reopens a decided application", () => {
    for (const status of ["accepted", "declined", "withdrawn", "auto_closed"]) {
      expect(transitionApplication(status, "accept", "founder")).toMatchObject({ ok: false, reason: "no_transition", allowed: [] });
    }
  });

  it("covers every application status the schema allows", () => {
    expect([...applicationMachine.states]).toEqual([...APPLICATION_STATUSES]);
  });
});
