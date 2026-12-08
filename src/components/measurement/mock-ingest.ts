import type { IngestStatus } from "@/components/results/results-contract";
import type { IngestActions, IngestViewState } from "./ingest-view";

// Review aids: the measurement screen in every state, on invented data. The site key below is a made-up public key.
const BASE: IngestStatus = {
  state: "waiting",
  site_key: "pk_sample_0123abcd",
  script_url: "https://example.com/p.js",
  domains: ["northwind.example.com"],
  first_ping_at: null,
  last_event_at: null,
  counted: 0,
  dropped: [],
  dropped_total: 0,
  window_days: 7,
};

export const MOCK_INGEST_STATES = ["not-installed", "waiting", "connected", "connected-dropped", "no-snippet", "loading", "error", "denied", "expired"] as const;

export function findMockIngest(state: string): IngestViewState | null {
  switch (state) {
    case "not-installed":
      return { state: "ready", status: { ...BASE, state: "not_installed", domains: [] } };
    case "waiting":
      return { state: "ready", status: BASE };
    case "connected":
      return { state: "ready", status: { ...BASE, state: "connected", first_ping_at: "2026-12-07T09:30:00.000Z", last_event_at: "2026-12-08T14:05:00.000Z", counted: 64 } };
    case "connected-dropped":
      return {
        state: "ready",
        status: {
          ...BASE,
          state: "connected",
          first_ping_at: "2026-12-07T09:30:00.000Z",
          last_event_at: "2026-12-08T14:05:00.000Z",
          counted: 64,
          dropped: [
            { reason: "origin_mismatch", count: 5 },
            { reason: "rate_limited", count: 2 },
            { reason: "bad_signature", count: 0 },
          ],
          dropped_total: 7,
        },
      };
    case "no-snippet":
      return { state: "ready", status: { ...BASE, state: "not_installed", site_key: null, script_url: null } };
    case "loading":
      return { state: "loading" };
    case "error":
      return { state: "error" };
    case "denied":
      return { state: "denied" };
    case "expired":
      return { state: "expired" };
    default:
      return null;
  }
}

// The sample check answers "not seen" the first time and "seen" the second, so both outcomes can be tried.
export function sampleIngestActions(): IngestActions {
  let presses = 0;
  return {
    check: async () => {
      presses += 1;
      return presses < 2
        ? { ok: true, check: { seen: false, seen_at: null } }
        : { ok: true, check: { seen: true, seen_at: "2026-12-08T14:05:00.000Z" } };
    },
    retry: () => undefined,
  };
}
