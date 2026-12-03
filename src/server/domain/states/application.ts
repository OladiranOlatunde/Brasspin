import { APPLICATION_STATUSES, type ApplicationStatus } from "@/server/domain/enums";
import { applyEvent, defineMachine, type Actor, type Transition } from "@/server/domain/states/machine";

// PRD 10.5.2.
export type ApplicationEvent = "accept" | "decline" | "withdraw" | "auto_close";

export type ApplicationGuard = "founderInactivityLimitElapsed";

const transitions: readonly Transition<ApplicationStatus, ApplicationEvent, ApplicationGuard>[] = [
  {
    // Effect: a deal is created and terms are frozen. The PRD lists no guard (gap G-APP-1).
    event: "accept",
    from: ["submitted"],
    to: "accepted",
    actors: ["founder"],
    guards: [],
    source: "PRD 10.5.2: submitted --accept--> accepted (deal created)",
  },
  {
    event: "decline",
    from: ["submitted"],
    to: "declined",
    actors: ["founder"],
    guards: [],
    source: "PRD 10.5.2: submitted --decline--> declined",
  },
  {
    event: "withdraw",
    from: ["submitted"],
    to: "withdrawn",
    actors: ["creator"],
    guards: [],
    source: "PRD 10.5.2: submitted --withdraw--> withdrawn",
  },
  {
    // Effect: founder reliability event no_response_7d.
    event: "auto_close",
    from: ["submitted"],
    to: "auto_closed",
    actors: ["tick"],
    guards: ["founderInactivityLimitElapsed"],
    source: "PRD 10.5.2: submitted --7 days no founder action--> auto_closed; tick T1",
  },
];

export const applicationMachine = defineMachine({
  name: "application",
  states: APPLICATION_STATUSES,
  transitions,
});

export function transitionApplication(
  status: string,
  event: ApplicationEvent,
  actor: Actor,
  facts: Partial<Record<ApplicationGuard, boolean>> = {},
) {
  return applyEvent(applicationMachine, status, event, actor, facts);
}
