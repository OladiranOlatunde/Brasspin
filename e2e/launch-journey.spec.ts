import { test } from "@playwright/test";

/**
 * Launch journey, end to end: founder invites a creator → creator accepts → deal → creator delivers → tracking click →
 * statement → founder marks paid → receipt → deal completed. Run once with BOARD_ENABLED and APPLICATIONS_ENABLED both
 * off and once with both on (the journey must not depend on the board).
 *
 * SKIPPED ON PURPOSE. Nothing here is faked: each step below is missing as of 7 Dec 2026 (checked on main with
 * `git ls-tree`), and the test stays skipped until every one exists. Un-skip only together with the steps.
 *
 * What exists on main and is NOT enough yet:
 *  - invite API: create, read, accept, decline, stop, resend, revoke (src/app/api/v1/invites, offers/.../invites).
 *  - deliverable API: draft, approve, fix, posts, extension, deal confirm.
 *  - creator page src/app/(app)/creator/invitations/[inviteId]/page.tsx (reads sample data).
 *
 * Missing, so the steps cannot run:
 *  1. A founder invite screen and a creator accept screen backed by the API, and the pricing page (frontend/pricing-invite,
 *     PR open, unmerged).
 *  2. Statement endpoints (create, read, versions) and a payment handshake: no statement or payment route exists under
 *     src/app/api (B-9, Backend).
 *  3. "Mark paid" and the receipt and completion transition behind it (B-9).
 *  4. A way to sign in as a given email in a test (the sign-in is by email link): a seeded session or a captured
 *     email. Also an email capture for the invite link, whose token is sealed in the outbox until a sender exists.
 *  5. A test hook to move the clock (the tick, the 72 hour confirm window, the post window).
 *  6. A staging URL, or a local build run with a test database. `pnpm build` is not run locally.
 *
 * Assertions the finished test must make, from the money rules and the pass rules:
 *  - amounts shown are the statement's integer cents, formatted; the page never says the product holds or moves money;
 *  - the invite token is not in any page URL after accept, any Referer, or any log;
 *  - the same journey produces the same deal and statement with the flags on and off.
 */
for (const flags of ["flags off", "flags on"] as const) {
  test.describe(`launch journey (${flags})`, () => {
    test.skip("invite → accept → deliver → tracking click → statement → mark paid → receipt → completed", async () => {
      throw new Error("The launch journey is not buildable yet. See the list of missing steps at the top of this file.");
    });
  });
}
