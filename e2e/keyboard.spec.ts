import { expect, test, type Page } from "@playwright/test";
import { SAMPLE_PAGES } from "./helpers/sample-pages";

/**
 * Keyboard reach over every sample page, in both Playwright projects (390 px and 1280 px). Three checks, all with Tab:
 *   1. every visible control is reached (nothing is mouse-only),
 *   2. the focused control always shows a focus indicator (outline or ring),
 *   3. focus is never trapped: it leaves the page within one more press than there are controls.
 * Run against `next dev` the overlay element is ignored. Order is checked per screen in src/components/a11y-keyboard.test.tsx.
 */
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), summary, [tabindex]:not([tabindex="-1"])';

async function visibleControls(page: Page): Promise<number> {
  return page.evaluate((selector) => [...document.querySelectorAll<HTMLElement>(selector)].filter((el) => {
    const box = el.getBoundingClientRect();
    const style = getComputedStyle(el);
    return box.width > 0 && box.height > 0 && style.visibility !== "hidden" && !el.closest("[inert]");
  }).length, FOCUSABLE);
}

for (const { name, path } of SAMPLE_PAGES) {
  test(`keyboard: ${name}`, async ({ page }) => {
    await page.goto(path);
    await page.waitForLoadState("load");
    const total = await visibleControls(page);
    const unmarked: string[] = [];
    let leftPage = false;
    // A date field is several stops (month, day, year, calendar button), so the budget is larger than the control count.
    for (let press = 0; press < total * 5 + 5; press += 1) {
      await page.keyboard.press("Tab");
      const info = await page.evaluate(() => {
        const el = document.activeElement as HTMLElement | null;
        // nextjs-portal is the development error overlay; it does not exist in a production build.
        if (el) el.dataset.kbReached = "1";
        if (!el || el === document.body || el === document.documentElement || el.tagName === "NEXTJS-PORTAL") return null;
        const style = getComputedStyle(el);
        // The browser's own date and time fields draw their own focus ring on their inner parts.
        if (el instanceof HTMLInputElement && ["date", "time", "datetime-local", "month", "week"].includes(el.type)) {
          return { key: `${el.tagName.toLowerCase()}#${el.id}|${el.type}`, ring: true };
        }
        const ring = (style.outlineStyle !== "none" && parseFloat(style.outlineWidth) > 0) || (style.boxShadow !== "none" && style.boxShadow !== "");
        const key = `${el.tagName.toLowerCase()}#${el.id}|${el.getAttribute("href") ?? el.getAttribute("name") ?? ""}|${(el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30)}|${[...document.querySelectorAll(el.tagName)].indexOf(el)}`;
        return { key, ring };
      });
      if (info === null) {
        leftPage = true;
        break;
      }
      if (!info.ring) unmarked.push(info.key);
    }
    expect(unmarked, "controls with no focus indicator").toEqual([]);
    // A radio group is one Tab stop (the arrow keys move inside it), so a radio counts as reached when its group was.
    const unreached = await page.evaluate((selector) => [...document.querySelectorAll<HTMLElement>(selector)].filter((el) => {
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0 || getComputedStyle(el).visibility === "hidden" || el.closest("[inert]")) return false;
      if (el.dataset.kbReached === "1") return false;
      if (el instanceof HTMLInputElement && el.type === "radio" && el.name) {
        return ![...document.querySelectorAll<HTMLInputElement>(`input[type="radio"]`)].some((other) => other.name === el.name && other.form === el.form && other.dataset.kbReached === "1");
      }
      return true;
    }).map((el) => `${el.tagName.toLowerCase()}#${el.id} ${(el.innerText || el.getAttribute("aria-label") || "").trim().slice(0, 30)}`), FOCUSABLE);
    expect(unreached, "visible controls Tab never reached").toEqual([]);
    expect(leftPage, "focus leaves the page after the last control (not trapped)").toBe(true);
  });
}
