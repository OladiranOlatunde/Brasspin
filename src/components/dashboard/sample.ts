// The dashboards read sample data until the /api/v1 endpoints exist. `?sample=` picks which situation to show,
// so every state can be reviewed. Remove this file with the sample data.
//   busy     several things need attention
//   waiting  everything is with the other side, or the first thing was just done
//   quiet    nothing needs attention
//   first    a new account with nothing yet
//   error    the data could not be loaded
export const SAMPLE_SCENARIOS = ["busy", "waiting", "quiet", "first", "error"] as const;
export type SampleScenario = (typeof SAMPLE_SCENARIOS)[number];

export const DEFAULT_SCENARIO: SampleScenario = "busy";

// The date every sample row is written against, so the screens stay coherent whenever they are opened.
export const SAMPLE_TODAY = "2026-12-03";

export function parseScenario(value: string | string[] | undefined): SampleScenario {
  const first = Array.isArray(value) ? value[0] : value;
  return (SAMPLE_SCENARIOS as readonly string[]).includes(first ?? "") ? (first as SampleScenario) : DEFAULT_SCENARIO;
}
