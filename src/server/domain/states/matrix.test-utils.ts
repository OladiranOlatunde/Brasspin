import { describe, expect, it } from "vitest";
import {
  allowedEvents,
  applyEvent,
  eventsOf,
  isTerminal,
  type Actor,
  type Machine,
} from "@/server/domain/states/machine";

export const ALL_ACTORS: readonly Actor[] = [
  "founder",
  "creator",
  "operator",
  "tick",
  "webhook",
  "system",
];

// One row of the expected table, transcribed by hand from the PRD in each test file.
// It is intentionally not read from the machine under test.
export type Expected = {
  event: string;
  from: readonly string[];
  to: string;
  actors: readonly Actor[] | null;
  guards: readonly string[];
};

const allTrue = (guards: readonly string[]) => Object.fromEntries(guards.map((g) => [g, true]));

// Exhaustive check: every (state, event) pair is either an allowed transition with the
// right target, or a forbidden one that is rejected with `no_transition`.
export function describeMachine(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- test helper over any machine
  machine: Machine<any, any, any>,
  expected: readonly Expected[],
  terminalStates: readonly string[],
) {
  const states = [...machine.states] as string[];
  const events = [...new Set(expected.map((row) => row.event))];

  const actorFor = (event: string): Actor => {
    const rows = expected.filter((row) => row.event === event);
    return rows.find((row) => row.actors !== null)?.actors?.[0] ?? "founder";
  };

  const factsFor = (event: string, state: string) => {
    const rows = expected.filter((row) => row.event === event && row.from.includes(state));
    return allTrue(rows.flatMap((row) => row.guards));
  };

  describe(`${machine.name} machine`, () => {
    it("has exactly the events the PRD table lists", () => {
      expect([...eventsOf(machine)].sort()).toEqual([...events].sort());
    });

    it("has exactly the states of the PRD enum", () => {
      const used = new Set(expected.flatMap((row) => [...row.from, row.to]));
      for (const state of used) expect(states, state).toContain(state);
    });

    describe("allowed transitions", () => {
      const rows = expected.flatMap((row) => row.from.map((from) => ({ ...row, from })));
      it.each(rows)("$event: $from -> $to", (row) => {
        const result = applyEvent(machine, row.from, row.event, actorFor(row.event), factsFor(row.event, row.from));
        expect(result).toMatchObject({ ok: true, from: row.from, to: row.to, event: row.event });
      });
    });

    describe("forbidden transitions: every other (state, event) pair", () => {
      const pairs = states.flatMap((state) =>
        events
          .filter((event) => !expected.some((row) => row.event === event && row.from.includes(state)))
          .map((event) => ({ state, event })),
      );
      it("covers the whole state x event grid", () => {
        const allowedCount = expected.reduce((n, row) => n + row.from.length, 0);
        expect(pairs.length + allowedCount).toBe(states.length * events.length);
      });
      it.each(pairs)("$event is rejected from $state", ({ state, event }) => {
        const result = applyEvent(machine, state, event, actorFor(event), allTrue(expected.flatMap((r) => r.guards)));
        expect(result.ok).toBe(false);
        expect(result).toMatchObject({ reason: "no_transition" });
        if (!result.ok) expect(result.allowed).toEqual(allowedEvents(machine, state));
      });
    });

    describe("actors", () => {
      const rows = expected
        .filter((row) => row.actors !== null)
        .flatMap((row) =>
          ALL_ACTORS.filter((actor) => !(row.actors as readonly Actor[]).includes(actor)).map((actor) => ({
            event: row.event,
            from: row.from[0] as string,
            guards: row.guards,
            actor,
          })),
        );
      it.each(rows)("$event cannot be fired by $actor", ({ event, from, guards, actor }) => {
        const result = applyEvent(machine, from, event, actor, allTrue(guards));
        expect(result).toMatchObject({ ok: false, reason: "actor_not_allowed" });
      });

      const open = expected.filter((row) => row.actors === null);
      if (open.length > 0) {
        it.each(open)("$event names no actor in the PRD, so the state change alone is checked", (row) => {
          for (const actor of ALL_ACTORS) {
            const result = applyEvent(machine, row.from[0] as string, row.event, actor, allTrue(row.guards));
            expect(result.ok, actor).toBe(true);
          }
        });
      }
    });

    describe("guards", () => {
      const rows = expected.flatMap((row) =>
        row.guards.map((guard) => ({
          event: row.event,
          from: row.from[0] as string,
          guard,
          guards: row.guards,
        })),
      );
      it.each(rows)("$event needs $guard", ({ event, from, guard, guards }) => {
        const facts = { ...allTrue(guards), [guard]: false };
        const result = applyEvent(machine, from, event, actorFor(event), facts);
        expect(result).toMatchObject({ ok: false, reason: "guard_failed" });
        if (!result.ok && result.reason === "guard_failed") expect(result.failedGuards).toContain(guard);
      });

      it.each(expected.filter((row) => row.guards.length > 0).map((row) => ({ event: row.event, from: row.from[0] as string, guards: row.guards })))(
        "$event fails when no facts are supplied",
        ({ event, from, guards }) => {
          const result = applyEvent(machine, from, event, actorFor(event), {});
          expect(result).toMatchObject({ ok: false, reason: "guard_failed" });
          if (!result.ok && result.reason === "guard_failed") {
            expect([...result.failedGuards].sort()).toEqual([...guards].sort());
          }
        },
      );

      it("treats a non-true fact as failed", () => {
        const row = expected.find((r) => r.guards.length > 0);
        if (!row) return;
        const facts = Object.fromEntries(row.guards.map((g) => [g, 1 as unknown as boolean]));
        const result = applyEvent(machine, row.from[0] as string, row.event, actorFor(row.event), facts);
        expect(result.ok).toBe(false);
      });
    });

    describe("edge cases", () => {
      it("rejects an unknown state", () => {
        const result = applyEvent(machine, "no_such_state", events[0] as string, "founder", {});
        expect(result).toMatchObject({ ok: false, reason: "unknown_state" });
      });
      it("rejects an unknown event", () => {
        const result = applyEvent(machine, states[0] as string, "no_such_event", "founder", {});
        expect(result).toMatchObject({ ok: false, reason: "unknown_event" });
      });
      it("reports the valid events of each state in `allowed`", () => {
        for (const state of states) {
          const fromTable = [...new Set(expected.filter((row) => row.from.includes(state)).map((row) => row.event))];
          expect([...allowedEvents(machine, state)].sort()).toEqual(fromTable.sort());
        }
      });
      it("has exactly the expected states with no way out", () => {
        const terminal = states.filter((state) => isTerminal(machine, state));
        expect(terminal.sort()).toEqual([...terminalStates].sort());
      });
      it("never reports success without a source citation", () => {
        for (const transition of machine.transitions) expect(transition.source).toMatch(/PRD/);
      });
    });
  });
}
