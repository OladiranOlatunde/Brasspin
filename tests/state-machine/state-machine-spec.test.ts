import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { describe, expect, it } from "vitest";
import { attempt, reachableFrom } from "./helpers/adapter";
import {
  ACTORS,
  DEFECTS,
  MACHINES,
  allowedPairs,
  forbiddenPairs,
  pairKey,
  silentPairs,
  type Actor,
  type AllowedTransition,
  type MachineSpec,
} from "./helpers/spec";

/**
 * Forbidden-transition specification for the offer, application, deal, deliverable and payment-statement machines.
 * Sources: docs/architecture/data-model.md section 5 (restating PRD section 10.5), PRD 10.6.1, US-05, US-06, US-11,
 * US-14, INV-13, AGENTS.md section 4.5 and section 11.
 *
 * Two layers:
 *  1. Spec integrity. Proves the transition tables in helpers/spec.ts match the enumerations in data-model.md, are
 *     internally consistent and reach every state.
 *  2. Behaviour. Runs the spec against the transition API shipped in PR #26 (src/server/domain/states) through
 *     helpers/adapter.ts. Nothing is skipped.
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

/** The actor used to exercise a row: its first named actor, or `system` when the PRD names none. */
function actorOf(row: AllowedTransition): Actor {
  return row.actors === "unspecified" ? "system" : (row.actors[0] ?? "system");
}

function rowFor(machine: MachineSpec, from: string, event: string): AllowedTransition {
  const row = machine.allowed.find((candidate) => candidate.from === from && candidate.event === event);
  if (!row) throw new Error(`${machine.name}: no allowed row for ${event} from ${from}`);
  return row;
}

const rowKey = (row: AllowedTransition) => `${row.event}: ${pairKey(row.from, row.to)}`;

// ---------------------------------------------------------------------------------------------------------------
// 1. Spec integrity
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

  it("payment states are awaiting_payment plus the four confirmation kinds in data-model.md", () => {
    const kinds = new Set(["founder_marked_paid", "creator_acknowledged", "creator_disputed", "auto_unacknowledged"]);
    expect(lists.some((list) => sameSet(list, kinds))).toBe(true);
    const payment = MACHINES.find((machine) => machine.name === "payment");
    expect(new Set(payment?.states)).toEqual(new Set(["awaiting_payment", ...kinds]));
  });

  it("dispute reasons exist in data-model.md", () => {
    const reasons = new Set(["not_received", "wrong_amount", "other"]);
    expect(lists.some((list) => sameSet(list, reasons))).toBe(true);
  });

  it.each(MACHINES)("$name: every row names known states and has a source", (machine) => {
    const known = new Set(machine.states);
    for (const row of machine.allowed) {
      expect(known.has(row.from), `${machine.name}: unknown state ${row.from}`).toBe(true);
      expect(known.has(row.to), `${machine.name}: unknown state ${row.to}`).toBe(true);
      if (row.from === row.to) expect(row.event, "the only self transition in the PRD is the offer extension").toBe("extend");
      expect(row.source.length).toBeGreaterThan(3);
      if (row.defect) expect(DEFECTS[row.defect], `${row.defect} is not described in DEFECTS`).toBeDefined();
    }
    for (const rejection of machine.guardRejections) {
      const row = rowFor(machine, rejection.from, rejection.event);
      for (const guard of rejection.failed) {
        expect(Object.keys(row.facts), `${machine.name}: ${rejection.event} has no guard ${guard}`).toContain(guard);
      }
      if (rejection.actor !== undefined) {
        expect(ACTORS).toContain(rejection.actor);
        expect(row.actors === "unspecified" || row.actors.includes(rejection.actor)).toBe(true);
      }
      expect(rejection.source.length).toBeGreaterThan(3);
    }
    for (const silent of machine.silent) {
      expect(known.has(silent.from)).toBe(true);
      expect(silent.to === "*" || known.has(silent.to)).toBe(true);
    }
    for (const state of machine.initial) expect(known.has(state)).toBe(true);
  });

  it.each(MACHINES)("$name: no duplicate (event, from) row, and no pair is both allowed and silent", (machine) => {
    const keys = machine.allowed.map((row) => `${row.event}|${row.from}`);
    expect(new Set(keys).size).toBe(keys.length);
    const silent = new Set(silentPairs(machine).map((pair) => pairKey(pair.from, pair.to)));
    expect(allowedPairs(machine).map((pair) => pairKey(pair.from, pair.to)).filter((key) => silent.has(key))).toEqual([]);
  });

  it.each(MACHINES)("$name: allowed, silent and forbidden pairs partition every ordered pair of states", (machine) => {
    const n = machine.states.length;
    const silent = new Set(silentPairs(machine).map((pair) => pairKey(pair.from, pair.to)));
    expect(allowedPairs(machine).length + silent.size + forbiddenPairs(machine).length).toBe(n * (n - 1));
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

  it("the founder is the only actor on payment marks and the creator the only actor on acknowledge and dispute", () => {
    const payment = MACHINES.find((machine) => machine.name === "payment");
    const byTarget = (to: string) => payment?.allowed.filter((row) => row.to === to).flatMap((row) => (row.actors === "unspecified" ? [] : row.actors));
    expect(new Set(byTarget("founder_marked_paid"))).toEqual(new Set(["founder"]));
    expect(new Set(byTarget("creator_acknowledged"))).toEqual(new Set(["creator"]));
    expect(new Set(byTarget("creator_disputed"))).toEqual(new Set(["creator"]));
  });
});

// ---------------------------------------------------------------------------------------------------------------
// 2. Behaviour, against src/server/domain/states
// ---------------------------------------------------------------------------------------------------------------

function behaviour(machine: MachineSpec): void {
  describe(`${machine.name} machine`, () => {
    it.each(forbiddenPairs(machine).map((pair) => ({ ...pair, label: pairKey(pair.from, pair.to) })))(
      "forbids $label for every actor, over every event, with every guard satisfied",
      ({ from, to }) => {
        for (const actor of ACTORS) {
          expect(reachableFrom(machine.name, from, actor), `${actor} must not move ${machine.name} ${from} -> ${to}`).not.toContain(to);
        }
      },
    );

    const implemented = machine.allowed.filter((row) => row.defect === undefined);
    const defective = machine.allowed.filter((row) => row.defect !== undefined);

    it.each(implemented.map((row) => ({ row, label: rowKey(row) })))("allows $label for its named actors with every guard true", ({ row }) => {
      const actors = row.actors === "unspecified" ? (["system"] as const) : row.actors;
      for (const actor of actors) {
        const result = attempt(machine.name, row.from, row.event, actor, row.facts);
        expect(result.ok, `${actor} should move ${machine.name} ${rowKey(row)} (${result.reason ?? "ok"})`).toBe(true);
        expect(result.stateAfter).toBe(row.to);
      }
    });

    // The PRD requires these and the shipped machine lacks them. it.fails is green while the defect exists and goes red
    // the day it is fixed, which is the signal to remove the pin and the `defect` tag in helpers/spec.ts.
    for (const row of defective) {
      it.fails(`${row.defect} is still open: ${rowKey(row)}`, () => {
        const result = attempt(machine.name, row.from, row.event, actorOf(row), row.facts);
        expect(result.ok).toBe(true);
        expect(result.stateAfter).toBe(row.to);
      });
    }

    const wrongActor = implemented.flatMap((row) =>
      row.actors === "unspecified"
        ? []
        : ACTORS.filter((actor) => !row.actors.includes(actor)).map((actor) => ({ label: `${rowKey(row)} by ${actor}`, row, actor })),
    );

    it.each(wrongActor)("refuses $label and leaves the state alone", ({ row, actor }) => {
      const result = attempt(machine.name, row.from, row.event, actor, row.facts);
      expect(result.ok).toBe(false);
      expect(result.stateAfter).toBe(row.from);
      expect(result.reason).toBe("actor_not_allowed");
    });

    it.each(implemented.filter((row) => Object.keys(row.facts).length > 0).map((row) => ({ row, label: rowKey(row) })))(
      "$label is refused when no guard fact is supplied",
      ({ row }) => {
        const result = attempt(machine.name, row.from, row.event, actorOf(row), {});
        expect(result.ok).toBe(false);
        expect(result.stateAfter).toBe(row.from);
        expect(result.reason).toBe("guard_failed");
        expect([...(result.failedGuards ?? [])].sort()).toEqual(Object.keys(row.facts).sort());
      },
    );

    const flips = implemented.flatMap((row) => Object.keys(row.facts).map((guard) => ({ row, guard, label: `${rowKey(row)} when ${guard} is false` })));

    it.each(flips)("refuses $label", ({ row, guard }) => {
      const result = attempt(machine.name, row.from, row.event, actorOf(row), { ...row.facts, [guard]: false });
      expect(result.ok).toBe(false);
      expect(result.stateAfter).toBe(row.from);
      expect(result.reason).toBe("guard_failed");
      expect(result.failedGuards).toEqual([guard]);
    });

    it.each(machine.guardRejections.map((rejection) => ({ rejection, label: `${rejection.event} from ${rejection.from} without ${rejection.failed.join(", ")} (${rejection.source})${rejection.actor ? ` by ${rejection.actor}` : ""}` })))(
      "PRD case: refuses $label",
      ({ rejection }) => {
        const row = rowFor(machine, rejection.from, rejection.event);
        const facts = { ...row.facts, ...Object.fromEntries(rejection.failed.map((guard) => [guard, false])) };
        const result = attempt(machine.name, rejection.from, rejection.event, rejection.actor ?? actorOf(row), facts);
        expect(result.ok).toBe(false);
        expect(result.stateAfter).toBe(rejection.from);
        expect(result.reason).toBe("guard_failed");
        expect([...(result.failedGuards ?? [])].sort()).toEqual([...rejection.failed].sort());
      },
    );

    it("a refused attempt lists the valid events of the starting state (PRD 10.6.1 details.allowed)", () => {
      const sample = implemented[0];
      if (!sample) return;
      const refused = attempt(machine.name, sample.from, sample.event, "system", {});
      expect(refused.ok).toBe(false);
      expect(Array.isArray(refused.allowed)).toBe(true);
      expect(refused.allowed).toContain(sample.event);
    });
  });
}

describe("harness sanity: the forbidden-pair probe can detect a reachable target", () => {
  it.each(MACHINES.flatMap((machine) => allowedPairs(machine).map((pair) => ({ machine, ...pair, label: `${machine.name} ${pairKey(pair.from, pair.to)}` }))))(
    "reaches $label when a named actor and every guard are present",
    ({ machine, from, to }) => {
      const reached = ACTORS.flatMap((actor) => reachableFrom(machine.name, from, actor));
      const implemented = machine.allowed.some((row) => row.from === from && row.to === to && row.defect === undefined);
      expect(reached.includes(to), `${machine.name} ${from} -> ${to}`).toBe(implemented);
    },
  );
});

MACHINES.forEach(behaviour);

// ---------------------------------------------------------------------------------------------------------------
// Gaps and work that needs another layer
// ---------------------------------------------------------------------------------------------------------------

describe("PRD gaps: silent or contradictory, so nothing is asserted (each is listed in the PR)", () => {
  it.todo("SM-GAP-01 offer: exits from expired and closed. Terminal, or can a founder reopen? Effect on submitted applications (OQ-38)");
  it.todo("SM-GAP-02 offer: filled -> live when a slot reopens (expired_unconfirmed, cancelled, lapsed all say 'slot reopens'; INV-01)");
  it.todo("SM-GAP-03 deal and payment: disputed has no exit. Can it be resolved, and by whom? Dispute is recorded, never mediated (US-11)");
  it.todo("SM-GAP-04 deal and payment: can completed_unacknowledged / auto_unacknowledged later become completed / creator_acknowledged if the creator acts late? (US-11 says it does not count as confirmed)");
  it.todo("SM-GAP-05 deal: awaiting_confirmation -> cancelled. Cancel is drawn from active only; can either party cancel before confirmation?");
  it.todo("SM-GAP-06 deal: an invite that expires has no state. US-14 covers a declined rebook only (decline is SM-DEF-01); expiry is unspecified");
  it.todo("SM-GAP-07 deliverable: (any non-terminal) -> cancelled when the deal is cancelled is implied, not drawn (OQ-37)");
  it.todo("SM-GAP-08 deliverable: pending -> posted when require_draft_link is true. The diagram allows pending|draft_approved -> posted; can the creator skip a required draft? (shipped as G-DELIV-2: allowed)");
  it.todo("SM-GAP-09 deliverable: the 10.5.4 diagram chains 'draft_submitted <--> changes_requested --> draft_approved' ambiguously. The data-model.md table (draft_submitted -> draft_approved) is used here");
  it.todo("SM-GAP-10 payment: revise after founder_marked_paid, creator_acknowledged or creator_disputed. Allowed? What happens to the earlier founder_marked_paid and to the receipt (OQ-39)");
  it.todo("SM-GAP-11 payment: a second founder_marked_paid (partial payment, 'Partial payment -> founder enters the amount') is neither allowed nor forbidden");
  it.todo("SM-GAP-12 payment: are method, reference and amount required on mark-paid? data-model.md has them nullable; PRD 10.6.3 shows all three");
  it.todo("SM-GAP-13 deal: creator confirmation after expiry. US-05 says the application becomes 'expired_unconfirmed', but applications have no such state; data-model.md puts it on the deal");
  it.todo("SM-GAP-14 deal: schema default status is 'active' but accept must yield awaiting_confirmation. A deal inserted without a status skips creator confirmation (OQ-36)");
  it.todo("SM-GAP-15 self transitions: only offer live -> live (extend, T13) is specified. Is any other no-op transition an error or a silent success?");
  it.todo("SM-GAP-16 who may resume a paused offer: founder only, or also operator after an operator or refund pause? (shipped: any actor, PRD names none)");
  it.todo("SM-GAP-17 operator: PRD 10.10 says operator actions are audited but does not say which transitions an operator may force (only offer pause is named)");
  it.todo("SM-GAP-18 payment: revise-once (v1 -> v2) is not a transition in the shipped payment machine (G-STMT-1, OQ-39). Add cases when Backend defines it");
  it.todo("SM-GAP-19 deal: expire_unconfirmed (72 h) names no actor in the PRD, so the shipped machine accepts any actor. A user-facing route must never expose it (PRD 10.10)");
});

describe("work that needs the service layer or a database (not testable on the pure machine)", () => {
  it.todo("NEEDS-SERVICE refusal to HTTP code: no_transition and guard_failed -> 409 state_conflict with details.allowed, actor_not_allowed -> 403 forbidden, bad input -> 422 validation_error (PRD 10.6.1). The machine returns reasons only");
  it.todo("NEEDS-SERVICE time windows become boolean facts from config: 72 h (C-53), 3 days (C-31, C-32, C-10), 7 days (C-05, C-11, C-33), due + 3 / + 7 days (C-08, C-09). Boundary cases at exactly N - 1 and N");
  it.todo("NEEDS-SERVICE application accept: slots are respected (US-05) and a promo code in use on another deal gives 409 (IR-18). The shipped application machine has no guard for either (G-APP-1)");
  it.todo("NEEDS-SERVICE log a post: https only and platform host allowlist, folded into the single postUrlValid fact. URL cases (http, userinfo, lookalike host, javascript:) need the validator");
  it.todo("NEEDS-SERVICE dispute input: reason in (not_received, wrong_amount, other) and a note of at most 300 characters (data-model 5.5)");
  it.todo("NEEDS-SERVICE revise once with a reason: a second revision and an empty reason are refused (US-11, data-model 5.5)");
  it.todo("NEEDS-DB a rejected attempt writes no audit_log row and enqueues no outbox email; an accepted one writes exactly one audit_log row in the same transaction (AGENTS 4.5, PRD 10.5). Needs the real-Postgres integration harness");
  it.todo("NEEDS-DB two actors race on one row (for example founder cancel and creator post): exactly one wins, the other gets 409 (FOR UPDATE SKIP LOCKED, PRD 10.11)");
  it.todo("NEEDS-DB double-click accept is idempotent by application_id and creates one deal (US-05 edge case)");
  it.todo("NEEDS-DB no direct UPDATE of any status column bypasses the transition functions: CHECK constraints reject unknown values; a grep or lint rule rejects 'set status' outside the named functions (AGENTS 4.5, 17)");
  it.todo("NEEDS-DB append-only tables: UPDATE and DELETE on settlements, payment_confirmations, audit_log, click_events and conversion_events are refused for the application role (data-model 9)");
});
