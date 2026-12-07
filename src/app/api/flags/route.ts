import { readFeatureFlags } from "@/config/feature-flags";

export const dynamic = "force-dynamic";

// Founder decision 2 (5 Dec 2026): what the server has switched on, so the front end never guesses.
// Read-only and computed per request from the environment. Booleans only: no variable names, no
// values, no user data, so it is safe to serve without a session. No-store because a flag change
// takes effect on the next deploy and a stale answer would show a screen the server then 404s.
export async function GET() {
  const flags = readFeatureFlags();
  return Response.json(
    { board: flags.boardEnabled, applications: flags.applicationsEnabled },
    { headers: { "cache-control": "no-store" } },
  );
}
