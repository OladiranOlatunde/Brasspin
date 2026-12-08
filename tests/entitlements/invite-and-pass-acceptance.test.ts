import { describe, it } from "vitest";

// QA acceptance matrix for invite-first deals and the two passes. EXECUTES NO ASSERTIONS YET.
//
// Verified on 5 Dec 2026: no invite, pass or seat code exists on origin/main or on any open branch (no deal_invites
// table, no passes table, no CAMPAIGN_PASS or FOUNDING_ANNUAL constant, no /invite or /pricing route). ADR-034,
// ADR-035 and ADR-036 are Proposed, so their numbers are proposals, not approved requirements. These todos name the
// observable behaviour each clause must produce, so the builder implements against a fixed bar and the QA owner turns
// each todo into a test in the same PR as the code. A todo is not a pass, and it is not counted as coverage.
//
// Tags: [ADR-034 s] = clause of the invite-first ADR, [ADR-035 s] = passes ADR, [Founder] = founder decision of 5 Dec.
// Where a todo needs a real Postgres it is marked (db): it goes in a *.db.test.ts file (AGENTS.md section 7).

describe("invite tokens", () => {
  describe("single use", () => {
    it.todo("accept consumes the token in the same transaction that binds the creator and moves invited to awaiting_confirmation [ADR-034 2.3, 2.5] (db)");
    it.todo("a second accept of the same token returns the same result as the first when the Idempotency-Key matches, and creates no second deal binding [ADR-034 8] (db)");
    it.todo("a second accept with a different Idempotency-Key is refused and leaves exactly one deal binding [ADR-034 8] (db)");
    it.todo("two simultaneous accepts of one token produce exactly one binding and one audit_log row (db, 20 concurrent callers) [ADR-034 8]");
    it.todo("opening the invite page (GET) does not consume the token [ADR-034 2.3]");
    it.todo("decline also ends the token; a later accept of that token is refused [ADR-034 2.3]");
    it.todo("an email-client link preview or prefetch (GET, HEAD) never accepts and never mutates [Designer 5: no auto-accept on GET]");
  });

  describe("expiry", () => {
    it.todo("a token is valid one second before expires_at and refused at expires_at, using an injected clock, never the wall clock [ADR-034 2.3]");
    it.todo("the lifetime is read from config (INVITE_TTL_DAYS), not a literal: changing the constant changes the test boundary [Founder 4 pattern, AGENTS 4.6]");
    it.todo("the tick moves an unaccepted, expired invite to expired_unconfirmed, releases the slot and writes no reliability event; running the tick twice changes nothing [ADR-034 3, 4]");
    it.todo("an expired invite and an unknown token return an identical response: same status, body and headers, so a visitor cannot tell them apart [ADR-034 2.3]");
    it.todo("a paused offer blocks accept with 409 state_conflict, the invite stays valid to its own expiry, and resume plus resend restarts the lifetime [ADR-034 3]");
  });

  describe("replay and resend", () => {
    it.todo("resend mints a new token, the old token is refused, and the old and new tokens never both work [ADR-034 2.3]");
    it.todo("a replayed accept after success (lost response, double tap) returns the stored result and sends no second email and creates no second deal [ADR-034 8, Designer 8]");
    it.todo("an accept for a token whose terms hash no longer matches the frozen terms is refused with 'This invite is no longer current' and never substitutes terms [Designer 5]");
    it.todo("resend is limited by the send cap and cooldown from config, and a revoked invite cannot be resent [ADR-034 4.3]");
    it.todo("a suppressed address ('I don't know this person', stop) cannot be invited again by any founder, and the founder sees a neutral message that does not say why [ADR-034 4.2]");
  });

  describe("cross-tenant", () => {
    it.todo("founder B cannot list, resend, revoke or read founder A's invites: every route calls can() and returns the same 404 as a missing invite [ADR-034 2.8, 6]");
    it.todo("a founder cannot send an invite for another founder's offer; the response matches a non-existent offer [PRD 10.10]");
    it.todo("list endpoints never return a token or a token hash, for the owner either [ADR-034 2.8]");
    it.todo("a signed-in user whose verified email differs from the invited address cannot accept, even holding the valid token; the address comes from the verified session, never a client field [ADR-034 2.5, 6]");
    it.todo("an unauthenticated token holder can read the invite, decline and stop, and can do nothing else; accept needs sign-in [ADR-034 2.8]");
    it.todo("the invite page never shows the recipient's email, other invitees, or any other deal's data to an unauthenticated token holder [Designer 5]");
  });

  describe("renewal notices (not built; the Founding Annual Pass copy promises them)", () => {
    it.todo("a Founding Annual Pass gets one notice 30 days before ends_at and one 7 days before, each sent once, to the founder only [founder note 7 Dec 2026]");
    it.todo("no notice is sent for a refunded, ended or campaign pass, and a replayed tick does not send a second one");
  });

  describe("hashed at rest", () => {
    it.todo("deal_invites.token_hash is the SHA-256 hex of the token and the raw token appears in no column of any table (db: scan every text column after an invite is created) [ADR-034 2.3]");
    it.todo("token_hash is unique and a lookup is by hash; the plain token is never stored, logged or returned by any list endpoint [ADR-034 2.3, 2.8]");
    it.todo("the token is 32 CSPRNG bytes, base64url, 43 characters, and 1,000 generated tokens contain no duplicate [ADR-038 2.3; founder ruling 7 Dec: 256-bit, 7 days; pinned in tests/db/invite-abuse.db.test.ts]");
    it.todo("the token never appears in application logs, Sentry breadcrumbs, analytics events, Referer headers or OG metadata (capture them in a test run and grep) [ADR-034 2.3, 6]");
    it.todo("the invite page sends Cache-Control: no-store, Referrer-Policy: no-referrer, a noindex robots header, sets no cookie, and loads no third-party request [ADR-034 2.3]");
    it.todo("invitee email is stored as a keyed hash, not plain text, for suppression and the address lock [ADR-034 3]");
  });

  describe("rate limits", () => {
    it.todo("unknown-token lookups are rate limited per IP with the Postgres counter, and the limited response is indistinguishable from not-open until the limit [ADR-034 2.3]");
    it.todo("invites per founder per day and per address per day come from config and are enforced server-side [ADR-034 4]");
  });
});

describe("pass entitlement rules", () => {
  describe("config, not literals", () => {
    it.todo("prices, the five-deal limit, the seat limit and the term all come from src/config/constants.ts; a grep for 4900, 19900 and the literals 5, 20, 12 near pass code finds nothing outside config [Founder 4, AGENTS 4.6]");
    it.todo("changing the seat constant to 3 changes the seat cap to 3 with no other edit, and the database does not hard-code 20 [ADR-035 2.6]");
    it.todo("all pass money is integer cents; per-deal figures round UP to the next cent and are shown with 'about'; no float arithmetic outside src/lib/money.ts [ADR-035 2.4]");
  });

  describe("Campaign Pass deal limit (one launch, up to 5 deals)", () => {
    it.todo("deals 1 to 5 are allowed; the 6th invite or accept returns 402 payment_required with details.reason pass_deals_used and the options with per-deal maths [ADR-035 2.5]");
    it.todo("counted deals are exactly those that hold a slot: invited, awaiting_confirmation, active, measuring, awaiting_founder_review, statement_issued, paid_marked, completed, completed_unacknowledged, disputed [ADR-035 2.5]");
    it.todo("cancelled, expired_unconfirmed and lapsed deals free their slot and the founder can use it again [ADR-035 2.5]");
    it.todo("five concurrent invites on a pass with four used leave exactly five counted deals, never six (db) [ADR-035 2.5]");
    it.todo("no entitlement at all returns 402 with both products and neither pre-selected; there is no free listing for anyone [ADR-035 2.7, Designer 3]");
    it.todo("a refunded Campaign Pass pauses its bound offer and existing deals continue to settlement, receipt and payment [ADR-035 2.9]");
  });

  describe("Founding Annual Pass: no deal limit, a per-offer slot cap still applies, 12 months", () => {
    it.todo("the 6th, 20th and 100th active deal on an annual pass are all allowed; MAX_SLOTS_PER_OFFER (10) still caps one offer [ADR-035 2.5]");
    it.todo("the pass is active for exactly the configured term from activation, using an injected clock; after expiry new invites return 402, existing deals continue [ADR-035 2.5]");
  });

  describe("seat cap (first 20 founders)", () => {
    it.todo("21 simultaneous annual reservations produce exactly 20 pending or active seats, numbered 1 to 20 with no gap and no duplicate, and one clean refusal (db) [ADR-035 2.6, 8]");
    it.todo("the seat counter reads from the same count as the reservation and never shows a number the database would refuse [ADR-035 2.6]");
    it.todo("a reservation that lapses (hold minutes from config) frees the seat and the pass moves to failed [ADR-035 2.6]");
    it.todo("a payment that arrives after the hold lapsed and the seat is gone triggers an automatic refund and an email, and does not activate a 21st pass [ADR-035 2.6]");
    it.todo("a founder with one active or pending annual pass cannot reserve a second (partial unique index) (db) [ADR-035 3]");
    it.todo("a sold-out annual pass is unavailable with a stated reason and Campaign Pass stays selectable; nothing is substituted silently [Designer 3]");
    it.todo("no seat count is shown when the authoritative count is unavailable; the page says it could not check [Designer 3]");
  });

  describe("webhook replay (Polar)", () => {
    it.todo("a webhook with a bad signature is rejected with a safe error and changes nothing [AGENTS 6]");
    it.todo("a webhook outside the timestamp tolerance is rejected [AGENTS 6]");
    it.todo("the same event delivered twice activates the pass once, writes one audit_log row and sends one email (db) [ADR-035 3, AGENTS 6]");
    it.todo("events delivered out of order (refunded before paid) end in the correct final state and never reactivate a refunded pass [PRD webhooks]");
    it.todo("a paid amount different from the price in config is a billing error: the pass is not activated and the refund path runs [ADR-035 2.7, 2.8]");
    it.todo("the pass is never activated from the browser return URL; only a verified webhook activates it [Designer 4]");
    it.todo("a duplicate checkout request with the same Idempotency-Key returns the same session and reserves one seat [ADR-035 3]");
  });

  describe("tenant isolation", () => {
    it.todo("founder A cannot read, use or refund founder B's pass, and entitlement is looked up by the offer's own startup, never a client-supplied id [PRD 10.10]");
    it.todo("GET /passes/seats returns only the totals and no personal data, to an anonymous caller [ADR-035 3]");
  });
});
