import {
  allowedEvents,
  applicationMachine,
  applyEvent,
  dealMachine,
  deliverableMachine,
  eventsOf,
  offerMachine,
  paymentStatementMachine,
  type Machine,
} from "@/server/domain/states";
import type { Actor, Facts, MachineName } from "./spec";

/**
 * Binds the spec in ./spec.ts to the transition API Backend shipped in PR #26 (src/server/domain/states):
 * `applyEvent(machine, state, event, actor, facts)`. The machine definitions are plain data, so no I/O is involved.
 *
 * What the shipped API does not do, and so what is not tested here: it returns a `reason`, not an HTTP code (the
 * mapping to 409 / 403 / 422 of PRD 10.6.1 belongs to the service layer); it does not write `audit_log` (also the
 * service layer); and time windows arrive as boolean facts.
 */

const MACHINE_BY_NAME: Record<MachineName, Machine<string, string, string>> = {
  offer: offerMachine,
  application: applicationMachine,
  deal: dealMachine,
  deliverable: deliverableMachine,
  payment: paymentStatementMachine,
};

export type Reason = "unknown_state" | "unknown_event" | "no_transition" | "actor_not_allowed" | "guard_failed";

export interface AttemptResult {
  ok: boolean;
  /** The state after the attempt: the target on success, the starting state on any refusal. */
  stateAfter: string;
  reason?: Reason;
  failedGuards?: readonly string[];
  /** PRD 10.6.1: the valid events from the starting state, for a 409 `details.allowed`. */
  allowed?: readonly string[];
}

export function attempt(machine: MachineName, from: string, event: string, actor: Actor, facts: Facts): AttemptResult {
  const result = applyEvent(MACHINE_BY_NAME[machine], from, event, actor, facts);
  if (result.ok) return { ok: true, stateAfter: result.to };
  return {
    ok: false,
    stateAfter: from,
    reason: result.reason,
    allowed: result.allowed,
    ...(result.reason === "guard_failed" ? { failedGuards: result.failedGuards } : {}),
  };
}

/** A facts object in which every guard is satisfied, whatever its name. Used to give a forbidden pair its best chance. */
const EVERY_GUARD_TRUE: Facts = new Proxy({} as Facts, { get: () => true });

/** Every state the actor can reach from `from` in one step, over every event, with every guard satisfied. */
export function reachableFrom(machine: MachineName, from: string, actor: Actor): string[] {
  const definition = MACHINE_BY_NAME[machine];
  const reached = new Set<string>();
  for (const event of eventsOf(definition)) {
    const result = applyEvent(definition, from, event, actor, EVERY_GUARD_TRUE);
    if (result.ok) reached.add(result.to);
  }
  return [...reached];
}

export function eventsFrom(machine: MachineName, state: string): string[] {
  return allowedEvents(MACHINE_BY_NAME[machine], state);
}
