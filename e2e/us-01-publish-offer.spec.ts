import { test } from "@playwright/test";

/**
 * US-01: Founder publishes an offer in under 3 minutes (PRD section 6).
 * Scenarios to cover when un-skipped: create account and reach the builder; required fields only; start from a
 * template; pay terms explained in plain language; distribution-fit check; validation blocks a bad offer; preview
 * shows the creator's view and the link page; founder confirms authority; publish with a free founding slot.
 * Needs: a way to read the magic link in test, and a seeded database.
 */
test.skip("US-01 founder publishes an offer", async () => {
  throw new Error("US-01 is not implemented. Remove test.skip only together with the steps.");
});
