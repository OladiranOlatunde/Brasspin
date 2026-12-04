import { test } from "@playwright/test";

/**
 * US-04: Creator applies; profile appears on first application (PRD section 6).
 * Scenarios to cover when un-skipped: apply as a new creator through a magic link and land on the same offer; see the
 * money before applying, with the simulator labelled as an illustration; application fields; profile created on
 * submit; duplicate application shows the existing one; verified and self-reported handles are labelled honestly.
 * Needs: a way to read the magic link in test, and a seeded offer with a performance ladder.
 */
test.skip("US-04 creator applies to an offer", async () => {
  throw new Error("US-04 is not implemented. Remove test.skip only together with the steps.");
});
