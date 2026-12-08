// The install check (PRD 10.8.2 step 6, US-08 "Install and verify the pixel"). It answers from what the server has
// RECEIVED: the first verify event, or any event, from the startup's registered domain. It never fetches the
// founder's website (SSRF rule: no server-side fetch of a user-supplied URL; ADR-005). A test keeps this module and
// its repository free of any network call.

export type InstallState =
  // A verify event arrived: "Pixel connected", with the time of the first ping.
  | "verified"
  // Events arrived (for example signed server events) but no verify ping yet.
  | "receiving_events"
  // Nothing has arrived yet.
  | "waiting";

export type InstallStatus = { state: InstallState; verifiedAt: Date | null; lastEventAt: Date | null };

export type SiteSeen = { verifiedAt: Date | null; lastEventAt: Date | null };

export interface InstallCheckRepository {
  // The startup's pixel site, or null when it has none yet.
  findSiteSeen(startupId: string): Promise<SiteSeen | null>;
}

export function installStatus(seen: SiteSeen | null): InstallStatus {
  if (seen === null) return { state: "waiting", verifiedAt: null, lastEventAt: null };
  if (seen.verifiedAt !== null) return { state: "verified", ...seen };
  if (seen.lastEventAt !== null) return { state: "receiving_events", ...seen };
  return { state: "waiting", ...seen };
}

export function createInstallCheck(repo: InstallCheckRepository) {
  return { check: async (startupId: string): Promise<InstallStatus> => installStatus(await repo.findSiteSeen(startupId)) };
}
