import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// Route audit (OQ-56 Idempotency-Key, OQ-60 Origin). Every route file that can change state is listed
// here with how it is protected. A new mutating route fails this test until someone classifies it, so
// a route cannot ship with no Origin check and no decision about Idempotency-Key.
//
//  origin+key   Origin check, session, and a REQUIRED Idempotency-Key (OQ-56: publish and payment-adjacent POSTs,
//               plus every founder action that creates a deal or sends mail).
//  origin+key?  Origin check, session, and an Idempotency-Key that is honoured when sent.
//  origin       Origin check and session; repeating it is harmless by nature (PUT of the same state, or
//               it returns the existing row).
//  origin+token Origin check; the secret in the URL is the credential (invite decline and stop).
//  secret       Bearer secret, exempt from Origin (OQ-60, approved): the cron tick and the operator comp pass.
//  signature    Signed delivery from the payment provider; no browser involved.
//  signature|origin  Event ingest (PRD 10.6.2, "origin/HMAC checked"): a machine endpoint called cross-origin by the
//               founder's own site, so the same-origin check cannot apply. The header X-BD-Signature (HMAC, server path) or a
//               browser Origin in the startup's registered domains (pixel path) is the credential; it carries no cookie
//               and no session, so there is no CSRF to defend. Idempotent by event_id (a repeat answers `duplicate`).
//  authjs       Auth.js: its own CSRF token, plus the sign-in rate limit.
const PROTECTION: Record<string, string> = {
  "cron/tick": "secret",
  "v1/applications/[applicationId]/accept": "origin+key",
  "v1/applications/[applicationId]/decline": "origin+key?",
  "v1/auth/[...nextauth]": "authjs",
  "v1/deals/[dealId]/acknowledge": "origin+key",
  "v1/deals/[dealId]/confirm": "origin+key?",
  "v1/deals/[dealId]/dispute": "origin+key",
  "v1/deals/[dealId]/statement/mark-paid": "origin+key",
  "v1/deliverables/[deliverableId]/approve": "origin+key?",
  "v1/deliverables/[deliverableId]/draft": "origin+key?",
  "v1/deliverables/[deliverableId]/draft/approve": "origin+key?",
  "v1/deliverables/[deliverableId]/draft/changes": "origin+key?",
  "v1/deliverables/[deliverableId]/extension": "origin+key?",
  "v1/deliverables/[deliverableId]/extension/accept": "origin+key?",
  "v1/deliverables/[deliverableId]/extension/decline": "origin+key?",
  "v1/deliverables/[deliverableId]/fix": "origin+key?",
  "v1/deliverables/[deliverableId]/posts": "origin+key?",
  "v1/deliverables/[deliverableId]/resubmit": "origin+key?",
  "v1/invites/[token]/accept": "origin+key",
  "v1/invites/[token]/decline": "origin+token",
  "v1/invites/[token]/signin-link": "origin+token",
  "v1/invites/[token]/stop": "origin+token",
  "v1/offers": "origin+key?",
  "v1/operator/passes": "secret",
  "v1/offers/[offerRef]/applications": "origin",
  "v1/offers/[offerRef]/invites": "origin+key",
  "v1/offers/[offerRef]/invites/[inviteId]/resend": "origin+key",
  "v1/offers/[offerRef]/invites/[inviteId]/revoke": "origin+key",
  "v1/offers/[offerRef]/publish": "origin+key",
  "v1/passes": "origin+key",
  "v1/startups/me": "origin",
  "track/event": "signature|origin",
  "webhooks/polar": "signature",
};

const root = join(process.cwd(), "src/app/api");
const MUTATING = /export\s+(?:async\s+)?(?:function|const)\s+(?:POST|PUT|PATCH|DELETE)\b|export\s+const\s*\{[^}]*\b(?:POST|PUT|PATCH|DELETE)\b[^}]*\}/;

function routes(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return routes(path);
    return name === "route.ts" ? [path] : [];
  });
}

const mutating = routes(root)
  .filter((file) => MUTATING.test(readFileSync(file, "utf8")))
  .map((file) => relative(root, file).replace(/\/route\.ts$/, ""))
  .sort();

describe("mutating API routes are all classified", () => {
  it("every route that can change state is in the table above, and nothing else is", () => {
    expect(mutating).toEqual(Object.keys(PROTECTION).sort());
  });

  it("the protected-by-session classes name a handler that checks the Origin", () => {
    // The handler files carry the check; this keeps the claim honest at the file level.
    const files = readdirSync(join(process.cwd(), "src/server"))
      .map((dir) => join(process.cwd(), "src/server", dir, "handlers.ts"))
      .filter((file) => { try { return statSync(file).isFile(); } catch { return false; } });
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      const usesSession = /getUserId/.test(text);
      const isMutating = /\bPOST \/|\bPUT \//.test(text) || /async (create|accept|decline|publish|put|confirm|apply)\(/.test(text);
      if (usesSession && isMutating) expect(text, file).toMatch(/checkSameOrigin/);
    }
  });
});
