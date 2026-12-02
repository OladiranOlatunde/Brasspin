import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { loadAdapter, type TransitionAdapter } from "./helpers/adapter";
import {
  ACTORS,
  MACHINES,
  forbiddenPairs,
  pairKey,
  silentPairs,
  type MachineSpec,
} from "./helpers/spec";

/**
 * Forbidden-transition specification for the offer, application, deal, deliverable and payment-statement machines.
 * Sources: docs/architecture/data-model.md section 5 (restating PRD section 10.5), PRD 10.6.1 (error codes), US-05,
 * US-06, US-11, US-14, INV-13, AGENTS.md section 4.5 and section 11.
 *
 * Two layers:
 *  1. Spec integrity. Always runs. Proves the transition tables in helpers/spec.ts match the enumerations in
 *     data-model.md, are internally consistent and reach every state.
 *  2. Behaviour. Needs a transition function. PRD 10.5 calls them "named functions" but names none, so nothing exists to
 *     test yet. These cases are skipped until a non-test file under src/ exports attemptTransition (contract in
 *     helpers/adapter.ts, a QA proposal).
 *
 * A pair that the PRD does not list is forbidden. A pair that data-model.md lists as "Not specified by the PRD" is
 * silent: it is never asserted either way and appears as an it.todo with a gap ID (listed in the PR).
 */

const DATA_MODEL = readFileSync(fileURLToPath(new URL("../../docs/architecture/data-model.md", import.meta.url)), "utf8");

function checkLists(text: string): Array<Set<string>> {
  const lists: Array<Set<string>> = [];
  for (const match of text.matchAll(/ in \(((?:`[^`]+`(?:, )?)+)\)/g)) {
    const body = match[1];
    if (body) lists.push(new Set([...body.matchAll(/`([^`]+)`/g)].map((item) => item[1] ?? "")));
  }
  return lists;
}

function sameSet(a: ReadonlySet<string>, b: ReadonlySet<string>): boolean {
  return a.size === b.size && [...a].every((item) => b.has(item));
}

const loaded = await loadAdapter();
const adapterMissing = loaded === null;

function adapter(): TransitionAdapter {
  if (loaded === null) throw new Error("no attemptTransition found under src/");
  return loaded.adapter;
}

// ---------------------------------------------------------------------------------------------------------------
// 1. Spec integrity (always runs)
// ---------------------------------------------------------------------------------------------------------------

describe("spec integrity: transition tables match data-model.md", () => {
  const lists = checkLists(DATA_MODEL);

  it.each(MACHINES.filter((machine) => machine.name !== "payment"))(
    "$name states equal a CHECK list in data-model.md",
    (machine) => {
      const expected = new Set(machine.states);
      expect(lists.some((list) => sameSet(list, expected)), `no CHECK list in data-model.md equals ${[...expected].join(", ")}`).toBe(true);
    },
  );

  it("payment states are derived from the four confirmation kinds in data-model.md", () => {
    const kinds = new Set(["founder_marked_paid", "creator_acknowledged", "creator_disputed", "auto_unacknowledged"]);
    expect(lists.some((list) => sameSet(list, kinds))).toBe(true);
  });

  it("dispute reasons used by the payment guard cases exist in data-model.md", () => {
    const reasons = new Set(["not_received", "wrong_amount", "other"]);
    expect(lists.some((list) => sameSet(list, reasons))).toBe(true);
  });

  it.each(MACHINES)("$name: every row names known states and has a source", (machine) => {
    const known = new Set(machine.states);
    for (const row of machine.allowed) {
      expect(known.has(row.from), `${machine.name}: unknown state ${row.from}`).toBe(true);
      expect(known.has(row.to), `${machine.name}: unknown state ${row.to}`).toBe(true);
      expect(row.from).not.toBe(row.to);
      expect(row.source.length).toBeGreaterThan(3);
    }
    for (const rejection of machine.guardRejections) {
      expect(known.has(rejection.from)).toBe(true);
      expect(known.has(rejection.to)).toBe(true);
      expect(ACTORS).toContain(rejection.actor);
      expect(rejection.source.length).toBeGreaterThan(3);
    }
    for (const silent of machine.silent) {
      expect(known.has(silent.from)).toBe(true);
      expect(silent.to === "*" || known.has(silent.to)).toBe(true);
    }
    for (const state of machine.initial) expect(known.has(state)).toBe(true);
  });

  it.each(MACHINES)("$name: no duplicate allowed pair, and no pair is both allowed and silent", (machine) => {
    const allowed = machine.allowed.map((row) => pairKey(row.from, row.to));
    expect(new Set(allowed).size).toBe(allowed.length);
    const silent = new Set(silentPairs(machine).map((pair) => pairKey(pair.from, pair.to)));
    expect(allowed.filter((key) => silent.has(key))).toEqual([]);
  });

  it.each(MACHINES)("$name: allowed, silent and forbidden pairs partition every ordered pair of states", (machine) => {
    const n = machine.states.length;
    const silent = new Set(silentPairs(machine).map((pair) => pairKey(pair.from, pair.to)));
    expect(machine.allowed.length + silent.size + forbiddenPairs(machine).length).toBe(n * (n - 1));
  });

  it.each(MACHINES)("$name: every state is reachable from an initial state", (machine) => {
    const edges = new Map<string, string[]>();
    for (const row of machine.allowed) edges.set(row.from, [...(edges.get(row.from) ?? []), row.to]);
    for (const pair of silentPairs(machine)) edges.set(pair.from, [...(edges.get(pair.from) ?? []), pair.to]);
    const seen = new Set<string>(machine.initial);
    const queue = [...machine.initial];
    for (let next = queue.shift(); next !== undefined; next = queue.shift()) {
      for (const to of edges.get(next) ?? []) {
        if (!seen.has(to)) {
          seen.add(to);
          queue.push(to);
        }
      }
    }
    expect(machine.states.filter((state) => !seen.has(state))).toEqual([]);
  });

  it.each(MACHINES)("$name: each guard rejection is on a forbidden or guarded pair, never a plain allowed one without a failing guard", (machine) => {
    const allowedContexts = new Map(machine.allowed.map((row) => [pairKey(row.from, row.to), JSON.stringify(row.context)]));
    for (const rejection of machine.guardRejections) {
      const key = pairKey(rejection.from, rejection.to);
      const passing = allowedContexts.get(key);
      if (passing !== undefined) {
        expect(JSON.stringify(rejection.context), `${machine.name}: "${rejection.name}" repeats the passing context`).not.toBe(passing);
      }
    }
  });

  it("the founder is the only actor on payment marks and the creator the only actor on acknowledge and dispute", () => {
    const payment = MACHINES.find((machine) => machine.name === "payment");
    const byTarget = (to: string) => payment?.allowed.filter((row) => row.to === to).flatMap((row) => (row.actors === "unspecified" ? [] : row.actors));
    expect(new Set(byTarget("paid_marked"))).toEqual(new Set(["founder"]));
    expect(new Set(byTarget("acknowledged"))).toEqual(new Set(["creator"]));
    expect(new Set(byTarget("disputed"))).toEqual(new Set(["creator"]));
  });
});

// ---------------------------------------------------------------------------------------------------------------
// 2. Behaviour (needs attemptTransition)
// ---------------------------------------------------------------------------------------------------------------

function behaviour(machine: MachineSpec): void {
  describe.skipIf(adapterMissing)(`${machine.name} machine`, () => {
    const forbidden = forbiddenPairs(machine);

    it.each(forbidden.map((pair) => ({ ...pair, label: pairKey(pair.from, pair.to) })))(
      "forbids $label for every actor",
      async ({ from, to }) => {
        for (const actor of ACTORS) {
          const result = await adapter().attemptTransition(machine.name, from, to, actor, {});
          expect(result.ok, `${actor} must not move ${machine.name} ${from} -> ${to}`).toBe(false);
          expect(result.stateAfter).toBe(from);
          expect(result.code).toBe("state_conflict");
          expect(Array.isArray(result.allowed)).toBe(true);
        }
      },
    );

    it.each(machine.allowed.map((row) => ({ ...row, label: pairKey(row.from, row.to) })))(
      "allows $label for its named actors (sanity: the guards can pass)",
      async (row) => {
        const actors = row.actors === "unspecified" ? [] : row.actors;
        for (const actor of actors) {
          const result = await adapter().attemptTransition(machine.name, row.from, row.to, actor, row.context);
          expect(result.ok, `${actor} should move ${machine.name} ${row.label}`).toBe(true);
          expect(result.stateAfter).toBe(row.to);
        }
      },
    );

    const wrongActor = machine.allowed.flatMap((row) =>
      row.actors === "unspecified"
        ? []
        : ACTORS.filter((actor) => !row.actors.includes(actor)).map((actor) => ({
            label: `${pairKey(row.from, row.to)} by ${actor}`,
            row,
            actor,
          })),
    );

    it.each(wrongActor)("rejects $label with 403 and leaves the state alone", async ({ row, actor }) => {
      const result = await adapter().attemptTransition(machine.name, row.from, row.to, actor, row.context);
      expect(result.ok).toBe(false);
      expect(result.stateAfter).toBe(row.from);
      expect(result.code).toBe("forbidden");
    });

    it.each(machine.guardRejections)("guard: $name", async (rejection) => {
      const result = await adapter().attemptTransition(machine.name, rejection.from, rejection.to, rejection.actor, rejection.context);
      expect(result.ok).toBe(false);
      expect(result.stateAfter).toBe(rejection.from);
      expect(result.code).toBe(rejection.code);
    });
  });
}

MACHINES.forEach(behaviour);

// ---------------------------------------------------------------------------------------------------------------
// Absent transition functions and gaps
// ---------------------------------------------------------------------------------------------------------------

describe.runIf(adapterMissing)("transition functions not found", () => {
  it.todo("no file under src/ exports attemptTransition yet: the behaviour cases are skipped until the backend lane lands transition functions (contract in helpers/adapter.ts)");
});

describe("PRD gaps: silent or contradictory, so nothing is asserted (each is listed in the PR)", () => {
  it.todo("SM-GAP-01 offer: exits from expired and closed. Terminal, or can a founder reopen? Effect on submitted applications (OQ-38)");
  it.todo("SM-GAP-02 offer: filled -> live when a slot reopens (expired_unconfirmed, cancelled, lapsed all say 'slot reopens'; INV-01)");
  it.todo("SM-GAP-03 deal and payment: disputed has no exit. Can it be resolved, and by whom? Dispute is recorded, never mediated (US-11)");
  it.todo("SM-GAP-04 deal and payment: can completed_unacknowledged / unacknowledged later become completed / acknowledged if the creator acts late? (US-11 says it does not count as confirmed)");
  it.todo("SM-GAP-05 deal: awaiting_confirmation -> cancelled. Cancel is drawn from active only; can either party cancel before confirmation?");
  it.todo("SM-GAP-06 deal: an invite that expires or is declined has no state. US-14 says a declined rebook becomes cancelled 'declined'; expiry is unspecified");
  it.todo("SM-GAP-07 deliverable: (any non-terminal) -> cancelled when the deal is cancelled is implied, not drawn (OQ-37)");
  it.todo("SM-GAP-08 deliverable: pending -> posted when require_draft_link is true. The diagram allows pending|draft_approved -> posted; can the creator skip a required draft?");
  it.todo("SM-GAP-09 deliverable: the 10.5.4 diagram chains 'draft_submitted <--> changes_requested --> draft_approved' ambiguously. The data-model.md table (draft_submitted -> draft_approved) is used here");
  it.todo("SM-GAP-10 payment: revise after paid_marked, completed or disputed. Allowed? What happens to the earlier founder_marked_paid and to the receipt (OQ-39)");
  it.todo("SM-GAP-11 payment: a second founder_marked_paid (partial payment, 'Partial payment -> founder enters the amount') is neither allowed nor forbidden");
  it.todo("SM-GAP-12 payment: are method, reference and amount required on mark-paid? data-model.md has them nullable; PRD 10.6.3 shows all three");
  it.todo("SM-GAP-13 deal: creator confirmation after expiry. US-05 says the application becomes 'expired_unconfirmed', but applications have no such state; data-model.md puts it on the deal");
  it.todo("SM-GAP-14 deal: schema default status is 'active' but accept must yield awaiting_confirmation. A deal inserted without a status skips creator confirmation (OQ-36)");
  it.todo("SM-GAP-15 self transitions: only offer live -> live (zero-applicant extension, T13) is specified. Is any other no-op transition an error or a silent success?");
  it.todo("SM-GAP-16 who may resume a paused offer: founder only, or also operator after an operator or refund pause? (data-model.md names no actor)");
  it.todo("SM-GAP-17 operator: PRD 10.10 says operator actions are audited but does not say which transitions an operator may force (only offer pause is named)");
  it.todo("NEEDS-DB a rejected attempt writes no audit_log row and enqueues no outbox email; an accepted one writes exactly one audit_log row in the same transaction (AGENTS 4.5, PRD 10.5). Needs the real-Postgres integration harness");
  it.todo("NEEDS-DB two actors race on one row (for example founder cancel and creator post): exactly one wins, the other gets 409 (FOR UPDATE SKIP LOCKED, PRD 10.11)");
  it.todo("NEEDS-DB double-click accept is idempotent by application_id and creates one deal (US-05 edge case)");
  it.todo("NEEDS-DB no direct UPDATE of any status column bypasses the transition functions: CHECK constraints reject unknown values; a grep or lint rule rejects 'set status' outside the named functions (AGENTS 4.5, 17)");
  it.todo("NEEDS-DB append-only tables: UPDATE and DELETE on settlements, payment_confirmations, audit_log, click_events and conversion_events are refused for the application role (data-model 9)");
});
