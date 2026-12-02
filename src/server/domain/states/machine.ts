// Generic, pure transition engine. No I/O, no clock, no randomness, no framework.
// A machine is a table of transitions copied from PRD 10.5. Nothing here decides
// business rules: time windows (72 h, 3 days, 7 days) and counts are computed by the
// caller from /src/config/constants.ts and passed in as boolean guard facts, so no
// literal from the PRD lives in this layer (AGENTS.md 4.6).

// Who performs a transition. `tick` is the scheduler (PRD 10.11), `webhook` a verified
// provider callback, `system` an automatic consequence of another change.
export type Actor = "founder" | "creator" | "operator" | "tick" | "webhook" | "system";

export type Transition<S extends string, E extends string, G extends string> = {
  readonly event: E;
  readonly from: readonly S[];
  readonly to: S;
  // null means the PRD names no actor for this transition. The engine then checks the
  // state change only. Authorisation is `can()` (PRD 10.10), never this layer.
  readonly actors: readonly Actor[] | null;
  // Facts the caller must report as true. Names are the PRD guard wording.
  readonly guards: readonly G[];
  // Where the PRD states this transition.
  readonly source: string;
};

export type Machine<S extends string, E extends string, G extends string> = {
  readonly name: string;
  readonly states: readonly S[];
  readonly transitions: readonly Transition<S, E, G>[];
};

export type TransitionFailure<E extends string, G extends string> =
  | { ok: false; reason: "unknown_state" | "unknown_event"; allowed: readonly E[] }
  | { ok: false; reason: "no_transition"; allowed: readonly E[] }
  | { ok: false; reason: "actor_not_allowed"; allowed: readonly E[] }
  | { ok: false; reason: "guard_failed"; allowed: readonly E[]; failedGuards: readonly G[] };

export type TransitionSuccess<S extends string, E extends string> = {
  ok: true;
  event: E;
  from: S;
  to: S;
  source: string;
};

export type TransitionResult<S extends string, E extends string, G extends string> =
  | TransitionSuccess<S, E>
  | TransitionFailure<E, G>;

export function defineMachine<S extends string, E extends string, G extends string>(
  machine: Machine<S, E, G>,
): Machine<S, E, G> {
  for (const transition of machine.transitions) {
    for (const state of [...transition.from, transition.to]) {
      if (!machine.states.includes(state)) {
        throw new Error(`${machine.name}: transition "${transition.event}" uses unknown state "${state}"`);
      }
    }
  }
  return machine;
}

export function eventsOf<S extends string, E extends string, G extends string>(
  machine: Machine<S, E, G>,
): E[] {
  return [...new Set(machine.transitions.map((transition) => transition.event))];
}

// Events that have a transition out of `state`, whoever may fire them. This is the
// `details.allowed` list of a 409 `state_conflict` (PRD 10.6.1).
export function allowedEvents<S extends string, E extends string, G extends string>(
  machine: Machine<S, E, G>,
  state: S,
): E[] {
  return [
    ...new Set(
      machine.transitions
        .filter((transition) => transition.from.includes(state))
        .map((transition) => transition.event),
    ),
  ];
}

// A state with no transition out of it. Derived from the table, not declared.
export function isTerminal<S extends string, E extends string, G extends string>(
  machine: Machine<S, E, G>,
  state: S,
): boolean {
  return allowedEvents(machine, state).length === 0;
}

export function applyEvent<S extends string, E extends string, G extends string>(
  machine: Machine<S, E, G>,
  state: string,
  event: string,
  actor: Actor,
  facts: Partial<Record<G, boolean>> = {},
): TransitionResult<S, E, G> {
  if (!machine.states.includes(state as S)) {
    return { ok: false, reason: "unknown_state", allowed: [] };
  }
  const current = state as S;
  const allowed = allowedEvents(machine, current);

  const candidates = machine.transitions.filter((transition) => transition.event === event);
  if (candidates.length === 0) {
    return { ok: false, reason: "unknown_event", allowed };
  }

  const fromHere = candidates.filter((transition) => transition.from.includes(current));
  if (fromHere.length === 0) {
    return { ok: false, reason: "no_transition", allowed };
  }

  const byActor = fromHere.filter(
    (transition) => transition.actors === null || transition.actors.includes(actor),
  );
  if (byActor.length === 0) {
    return { ok: false, reason: "actor_not_allowed", allowed };
  }

  let failedGuards: readonly G[] = [];
  for (const transition of byActor) {
    const missing = transition.guards.filter((guard) => facts[guard] !== true);
    if (missing.length === 0) {
      return {
        ok: true,
        event: transition.event,
        from: current,
        to: transition.to,
        source: transition.source,
      };
    }
    if (failedGuards.length === 0 || missing.length < failedGuards.length) failedGuards = missing;
  }
  return { ok: false, reason: "guard_failed", allowed, failedGuards };
}
