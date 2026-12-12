import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { SAMPLE_PAGES } from "./helpers/sample-pages";

/**
 * axe over every sample page, in both Playwright projects (390 px and 1280 px). Rules: WCAG 2.0, 2.1 and 2.2 A and AA
 * (the tag set axe ships), which includes colour contrast. A page with a violation fails with the rule ids and the
 * selectors in the message, so the report names what to fix.
 */
const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

for (const { name, path } of SAMPLE_PAGES) {
  test(`axe: ${name}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("load");
    const { violations } = await new AxeBuilder({ page }).withTags(TAGS).analyze();
    const summary = violations.map((violation) => `${violation.id} (${violation.impact}): ${violation.nodes.map((node) => node.target.join(" ")).join(" | ")}`);
    expect(summary).toEqual([]);
  });
}
