import { test } from "@playwright/test";

/**
 * US-02: Founding slot or $39 checkout (PRD section 6).
 * Scenarios to cover when un-skipped: founding partner slot with no checkout; paid listing through a hosted checkout
 * and activation by the webhook; the same webhook delivered twice activates once; abandoned payment stays pending.
 * Needs: a stub for the hosted checkout and a signed test webhook, because the real provider cannot run in e2e.
 */
test.skip("US-02 founder takes a founding slot or pays for a listing", async () => {
  throw new Error("US-02 is not implemented. Remove test.skip only together with the steps.");
});
