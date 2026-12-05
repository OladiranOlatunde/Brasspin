import { expect, test } from "@playwright/test";
import { auditDocument, smallTargets } from "./helpers/audit-document";
import { SAMPLE_PAGES } from "./helpers/sample-pages";

/**
 * Accessibility over every sample page, in both Playwright projects (390 px and 1280 px).
 *
 * Layer 1 (here, no dependency): the structural audit of helpers/audit-document.ts run in the real browser, plus
 * touch-target size and horizontal overflow at 390 px. The same audit already runs against the server-rendered markup in
 * tests/a11y (verified, jsdom).
 * Layer 2 (not in this PR): an axe scan with @axe-core/playwright, which covers colour contrast, focus order and the
 * rest. Blocked on the dependency: only Backend edits package.json (see PR "Needs another lane").
 *
 * Status: NOT executed in this PR (no browsers on the authoring machine; CI has no e2e job).
 */

// Mirrors KNOWN_DEFECTS in tests/a11y/sample-pages-structure.test.ts, by path. test.fail() is Playwright's
// expected-failure marker (like it.fails): green while the defect exists, red once it is fixed.
//   UX-A11Y-01: the not-found page has no h1.
//   UX-A11Y-02: an empty-state or card title renders as h3 directly under the page h1.
const HEADING_ORDER = [
  "/founder/offers?sample=first",
  "/founder/deals?sample=waiting",
  "/founder/deals?sample=first",
  ...["busy", "waiting", "quiet", "first"].map((sample) => `/founder/results?sample=${sample}`),
  "/creator/deals?sample=first",
  ...["busy", "waiting", "quiet", "first"].map((sample) => `/creator/earnings?sample=${sample}`),
];
const KNOWN_DEFECTS = new Map<string, string>([
  ["/offers/no-such-offer", "UX-A11Y-01 no h1"],
  ...HEADING_ORDER.map((path): [string, string] => [path, "UX-A11Y-02 h1 then h3"]),
]);

for (const { name, path } of SAMPLE_PAGES) {
  test.describe(name, () => {
    test("structure: headings, landmarks, names, ids, references", async ({ page }) => {
      const defect = KNOWN_DEFECTS.get(path);
      test.fail(defect !== undefined, defect ?? "");
      await page.goto(path);
      await page.waitForLoadState("load");
      // The function is sent to the page as source, so it must stay self-contained; undefined selects its defaults.
      expect(await page.evaluate(auditDocument, undefined)).toEqual([]);
    });

    test("touch targets are at least 44 px and nothing scrolls sideways (390 px only)", async ({ page }, info) => {
      test.skip(info.project.name !== "mobile-390", "Target size and overflow are specified for the 390 px layout.");
      await page.goto(path);
      await page.waitForLoadState("load");
      expect(await page.evaluate(smallTargets, 44)).toEqual([]);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
      expect(overflow, "horizontal overflow in px").toBeLessThanOrEqual(1);
    });
  });
}
