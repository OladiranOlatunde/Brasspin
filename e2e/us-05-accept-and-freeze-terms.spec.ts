import { test } from "@playwright/test";

/**
 * US-05: Founder reviews and accepts; terms are frozen (PRD section 6).
 * Scenarios to cover when un-skipped: review applications with no ranking or earnings prediction; accept creates a
 * deal with a frozen copy of the terms and a terms hash; the creator confirms the same terms within 72 hours; promo
 * code per creator; experiment mode assigns angles; slots are respected; unreviewed applications auto-close.
 * Needs: seeded applications, and a test hook to advance the clock for the 72 hour and 7 day timers.
 */
test.skip("US-05 founder accepts a creator and the terms freeze", async () => {
  throw new Error("US-05 is not implemented. Remove test.skip only together with the steps.");
});
