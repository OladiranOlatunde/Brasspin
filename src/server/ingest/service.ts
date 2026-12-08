import {
  INGEST_DROPPED_SUMMARY_DAYS,
  INGEST_RATE_LIMIT_PER_MINUTE,
  INGEST_RATE_WINDOW_MS,
  PIXEL_SECRET_ROTATION_GRACE_HOURS,
} from "@/config/constants";
import { exclusionReason } from "@/server/ingest/classify";
import { eventSchema, type IngestPayload } from "@/server/ingest/payload";
import type { IngestRepository, SiteRecord } from "@/server/ingest/repository";
import { openSiteSecret } from "@/server/ingest/secret-box";
import { parseSignatureHeader, verifySignature, withinClockSkew } from "@/server/ingest/signature";

// Authenticates one event, rate-limits it, classifies it and stores it (PRD 10.6.3, 10.8.4, 10.9).
// Two ways in, and the header decides which:
//   server path : X-BD-Signature present. Credential = HMAC with the startup's secret. No Origin needed.
//                 Stored with source "server" and evidence class "server_verified" (the founder-signed label).
//   pixel path  : no signature. Credential = a browser Origin that is one of the startup's registered domains.
//                 Stored with source "pixel" and evidence class "instrumented_client_event". The client's own
//                 clock is not trusted: occurred_at is the time of receipt.

export type IngestStatus = "counted" | "stored_excluded" | "duplicate";

export type IngestResult =
  | { kind: "accepted"; status: IngestStatus; allowOrigin: string | null }
  | { kind: "rejected"; status: 401 | 403 | 422 | 429 | 500; code: string; message: string; retryAfterSeconds?: number; details?: unknown };

export type IngestInput = {
  // The body as received, and the same body parsed as JSON.
  rawBody: Uint8Array;
  body: unknown;
  site: string;
  signatureHeader: string | null;
  origin: string | null;
};

export type IngestDeps = {
  repo: IngestRepository;
  // PIXEL_SECRET_KEY: the key material secrets are sealed under.
  secretKey: string;
  now: () => Date;
  limitPerMinute?: number;
};

const reject = (status: 401 | 403 | 422 | 429 | 500, code: string, message: string, extra: Partial<Extract<IngestResult, { kind: "rejected" }>> = {}): IngestResult => ({
  kind: "rejected",
  status,
  code,
  message,
  ...extra,
});

const UNAUTHORIZED = reject(401, "unauthorized", "The signature is not valid.");
const FORBIDDEN = reject(403, "forbidden", "This origin is not allowed to send events for this site.");

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "[::1]"]);

// The hostname of an Origin header, or null when it is not a usable origin (the string "null", a path, junk).
// https only, except for localhost, which is only ever counted as a test (IR-05).
function originHost(origin: string | null): { host: string; local: boolean } | null {
  if (origin === null) return null;
  try {
    const url = new URL(origin);
    if (url.origin !== origin) return null;
    const local = LOCAL_HOSTS.has(url.hostname);
    if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return null;
    return { host: url.hostname.toLowerCase(), local };
  } catch {
    return null;
  }
}

// Registered domains are stored as hostnames; tolerate a stray scheme, path or case.
const normaliseDomain = (domain: string) => domain.trim().toLowerCase().replace(/^https?:\/\//, "").replace(/[/:].*$/, "");

export function createIngestService(deps: IngestDeps) {
  const { repo, secretKey, now } = deps;
  const limit = deps.limitPerMinute ?? INGEST_RATE_LIMIT_PER_MINUTE;

  // The secrets that may verify now: the current one, and the previous one for 24 hours after a rotation.
  function activeSecrets(site: SiteRecord, at: Date): string[] | null {
    const secrets: string[] = [];
    const current = openSiteSecret(secretKey, site.secretEnc);
    if (current === null) return null;
    secrets.push(current);
    if (site.secretPrevEnc !== null && site.secretRotatedAt !== null) {
      const ageMs = at.getTime() - site.secretRotatedAt.getTime();
      if (ageMs >= 0 && ageMs <= PIXEL_SECRET_ROTATION_GRACE_HOURS * 3_600_000) {
        const previous = openSiteSecret(secretKey, site.secretPrevEnc);
        if (previous !== null) secrets.push(previous);
      }
    }
    return secrets;
  }

  return {
    async ingest(input: IngestInput): Promise<IngestResult> {
      const receivedAt = now();
      const site = await repo.findSite(input.site);
      const serverPath = input.signatureHeader !== null;

      // ---- Authenticate. An unknown site answers like a bad credential, so site ids cannot be probed.
      let allowOrigin: string | null = null;
      let fromLocalhost = false;
      if (serverPath) {
        const parsed = parseSignatureHeader(input.signatureHeader);
        if (parsed === null || site === null) return UNAUTHORIZED;
        if (!withinClockSkew(parsed.timestamp, receivedAt)) return UNAUTHORIZED;
        const secrets = activeSecrets(site, receivedAt);
        if (secrets === null) return reject(500, "internal_error", "The server could not read the site secret.");
        // Every candidate is checked (no early exit on the first), so timing does not say which secret matched.
        let verified = false;
        for (const secret of secrets) verified = verifySignature(secret, parsed, input.rawBody) || verified;
        if (!verified) return UNAUTHORIZED;
      } else {
        const origin = originHost(input.origin);
        if (origin === null || site === null) return FORBIDDEN;
        if (!site.domains.map(normaliseDomain).includes(origin.host)) return FORBIDDEN;
        allowOrigin = input.origin;
        fromLocalhost = origin.local;
      }

      // ---- Validate the full payload, now that the sender is known.
      const parsedBody = eventSchema.safeParse(input.body);
      if (!parsedBody.success) {
        const details = parsedBody.error.issues.map((issue) => ({ field: issue.path.join("."), rule: issue.code }));
        return reject(422, "validation_error", "The event is not valid.", { details });
      }
      const event: IngestPayload = parsedBody.data;
      if (!serverPath && (event.email_sha256 !== undefined || event.value_cents !== undefined)) {
        // PRD 10.6.3: email_sha256 is for the server path only. A value is money, and a browser must not set it.
        return reject(422, "validation_error", "These fields can only be sent with a signed server event.", {
          details: [
            ...(event.email_sha256 !== undefined ? [{ field: "email_sha256", rule: "server_only" }] : []),
            ...(event.value_cents !== undefined ? [{ field: "value_cents", rule: "server_only" }] : []),
          ],
        });
      }

      // ---- Rate limit, per startup, after authentication so that a stranger cannot spend a startup's budget.
      const windowStart = new Date(Math.floor(receivedAt.getTime() / INGEST_RATE_WINDOW_MS) * INGEST_RATE_WINDOW_MS);
      const window = await repo.consumeRateWindow(site.startupId, windowStart, limit);
      if (!window.allowed) {
        const retryAfterSeconds = Math.max(1, Math.ceil((windowStart.getTime() + INGEST_RATE_WINDOW_MS - receivedAt.getTime()) / 1000));
        return reject(429, "rate_limited", "Too many events. Try again shortly.", { retryAfterSeconds });
      }

      // ---- Classify and store.
      const occurredAt = serverPath && event.occurred_at !== undefined ? new Date(event.occurred_at) : receivedAt;
      const isConversion = event.type !== "verify" && event.type !== "ping";
      const ref = isConversion && event.ref !== undefined ? await repo.lookupRef(site.startupId, event.ref) : null;
      const reason = exclusionReason({
        type: event.type,
        test: event.test === true,
        fromLocalhost,
        refResolved: ref !== null,
        occurredAt,
        receivedAt,
        firstClickAt: ref?.firstClickAt ?? null,
      });
      const stored = await repo.insertConversion({
        siteId: site.siteId,
        startupId: site.startupId,
        linkId: ref?.linkId ?? null,
        clickToken: ref?.clickToken ?? null,
        eventId: event.event_id,
        eventType: event.type,
        occurredAt,
        receivedAt,
        source: serverPath ? "server" : "pixel",
        evidenceClass: serverPath ? "server_verified" : "instrumented_client_event",
        userRef: event.user_ref ?? null,
        emailSha256: serverPath ? (event.email_sha256 ?? null) : null,
        valueCents: serverPath ? (event.value_cents ?? null) : null,
        excludedReason: reason,
      });
      if (stored === "duplicate") return { kind: "accepted", status: "duplicate", allowOrigin };

      await repo.markSiteSeen(site.siteId, receivedAt, event.type === "verify");
      return { kind: "accepted", status: reason === null ? "counted" : "stored_excluded", allowOrigin };
    },

    // For the founder's results screen (no UI here): how many authenticated events were dropped by the rate limit.
    async droppedSummary(startupId: string, days = INGEST_DROPPED_SUMMARY_DAYS) {
      const since = new Date(now().getTime() - days * 86_400_000);
      const windows = await repo.droppedSince(startupId, since);
      return { since, total: windows.reduce((sum, row) => sum + row.dropped, 0), windows };
    },
  };
}

export type IngestService = ReturnType<typeof createIngestService>;
