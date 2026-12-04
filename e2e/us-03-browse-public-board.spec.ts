import { test } from "@playwright/test";

/**
 * US-03: Creator browses the public board with no account (PRD section 6).
 * Scenarios to cover when un-skipped: public board shows pay, deliverables, rights and slots with no sign-in wall;
 * filters are reflected in the URL; alert signup needs confirmation and offers one-click unsubscribe; an offer page
 * is indexable while an expired offer says it has ended and is noindex.
 * Needs: seeded live and expired offers, and a way to read the confirmation email in test.
 */
test.skip("US-03 creator browses the public board", async () => {
  throw new Error("US-03 is not implemented. Remove test.skip only together with the steps.");
});
