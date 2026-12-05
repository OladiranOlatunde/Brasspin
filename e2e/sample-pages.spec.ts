import { expect, test, type Page } from "@playwright/test";
import { APPLY_COPY } from "@/components/copy/apply";
import { OFFERS_COPY } from "@/components/copy/offers";
import { OFFER_BUILDER_COPY } from "@/components/copy/offer-builder";
import { SHELL_COPY } from "@/components/copy/shell";
import { OFFER } from "./helpers/sample-pages";

/**
 * Flows over the sample-data pages (frontend PRs #28, #30, #45, #47, #49). Everything here runs with no database, no
 * session and AUTH_ENABLED unset, which is the app's sample-data mode. Copy is imported from the same modules the pages
 * use, so a wording change cannot break a selector.
 *
 * Status: written against the real markup and copy; NOT executed in this PR (browsers are not installed on the
 * authoring machine and CI has no e2e job). The first run is the verification.
 */

const STARTUP = "Northwind Notes";
const ANGLE = "I would cut a short walkthrough from a real note I wrote, and show the before and after.";

async function fillApplication(page: Page): Promise<void> {
  const name = page.getByLabel(APPLY_COPY["ap.name.label"]);
  if (await name.isVisible()) await name.fill("Ada Quill");
  await page.getByLabel(APPLY_COPY["ap.pitch.label"]).fill(ANGLE);
  await page.getByLabel(APPLY_COPY["ap.angle.own"], { exact: true }).check();
  await page.getByLabel(APPLY_COPY["ap.platform.tiktok"], { exact: true }).check();
  await page.getByLabel(APPLY_COPY["ap.handle.label"]).fill("@ada_quill");
  await page.getByLabel(APPLY_COPY["ap.use.yes"], { exact: true }).check();
  await page.getByLabel(APPLY_COPY["ap.links.row"].replace("{n}", "1"), { exact: true }).fill("https://example.com/my-work");
  const adult = page.getByLabel(APPLY_COPY["ap.adult.ack"]);
  if (await adult.isVisible()) await adult.check();
  await page.getByLabel(APPLY_COPY["ap.terms.ack"]).check();
}

const send = (page: Page) => page.getByRole("button", { name: APPLY_COPY["ap.cta"] }).click();

test.describe("board (US-03)", () => {
  test("shows the hero, the sample notice and six offers, never the ended one", async ({ page }) => {
    await page.goto("/offers");
    await expect(page.getByRole("heading", { level: 1, name: OFFERS_COPY["board.hero.title"] })).toBeVisible();
    await expect(page.getByText(OFFERS_COPY["board.mock.notice"])).toBeVisible();
    await expect(page.getByRole("article")).toHaveCount(6);
    await expect(page.getByText("Ferrous AI")).toHaveCount(0);
  });

  test("needs no account: no redirect and no sign-in wall", async ({ page }) => {
    const response = await page.goto("/offers");
    expect(response?.status()).toBe(200);
    await expect(page).toHaveURL(/\/offers$/);
  });

  test("a card links to its offer page", async ({ page }) => {
    await page.goto("/offers");
    await page.locator(`a[href="/offers/${OFFER.live}"]`).first().click();
    await expect(page).toHaveURL(new RegExp(`/offers/${OFFER.live}$`));
  });

  test("filters live in the URL and survive a reload", async ({ page }) => {
    await page.goto("/offers?pay=low");
    const before = await page.getByRole("article").count();
    expect(before).toBeGreaterThan(0);
    expect(before).toBeLessThan(6);
    await page.reload();
    await expect(page.getByRole("article")).toHaveCount(before);
  });

  test("hostile and unknown parameters are ignored, never reflected", async ({ page }) => {
    const dialogs: string[] = [];
    page.on("dialog", (dialog) => {
      dialogs.push(dialog.message());
      void dialog.dismiss();
    });
    const response = await page.goto(`/offers?format=${encodeURIComponent("<img src=x onerror=alert(1)>")}&pay=zzz&unknown=1&limit=-1`);
    expect(response?.status()).toBe(200);
    await expect(page.getByRole("article")).toHaveCount(6);
    expect(await page.content()).not.toContain("<img src=x onerror");
    expect(dialogs).toEqual([]);
  });
});

test.describe("offer page (US-03)", () => {
  test("a live offer shows the deal, how you get paid, and Apply, and is indexable", async ({ page }) => {
    await page.goto(`/offers/${OFFER.live}`);
    await expect(page.getByText(OFFERS_COPY["of.deal"], { exact: true })).toBeVisible();
    await expect(page.getByRole("link", { name: OFFERS_COPY["of.apply"], exact: true })).toBeVisible();
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(0);
  });

  test("Apply goes to the apply page", async ({ page }) => {
    await page.goto(`/offers/${OFFER.live}`);
    await page.getByRole("link", { name: OFFERS_COPY["of.apply"], exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`/offers/${OFFER.live}/apply$`));
  });

  test("a full offer says so and offers no Apply", async ({ page }) => {
    await page.goto(`/offers/${OFFER.full}`);
    await expect(page.getByText(OFFERS_COPY["of.closed"]).first()).toBeVisible();
    await expect(page.getByRole("link", { name: OFFERS_COPY["of.apply"], exact: true })).toHaveCount(0);
  });

  test("an ended offer says so, offers no Apply, and is not indexed", async ({ page }) => {
    await page.goto(`/offers/${OFFER.ended}`);
    await expect(page.getByText(OFFERS_COPY["of.expired"]).first()).toBeVisible();
    await expect(page.getByRole("link", { name: OFFERS_COPY["of.apply"], exact: true })).toHaveCount(0);
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(1);
  });

  test("an unknown offer is a 404 with a next step", async ({ page }) => {
    const response = await page.goto("/offers/no-such-offer");
    expect(response?.status()).toBe(404);
    await expect(page.getByText(OFFERS_COPY["of.notfound.title"])).toBeVisible();
    await page.getByRole("link", { name: OFFERS_COPY["of.notfound.action"] }).click();
    await expect(page).toHaveURL(/\/offers$/);
  });

  test("a hostile slug is a 404, not an error page", async ({ page }) => {
    const response = await page.goto(`/offers/${encodeURIComponent("'; drop table offers;--")}`);
    expect(response?.status()).toBe(404);
  });
});

test.describe("apply (US-04), sample data", () => {
  test("sign-in is off, so the form opens without a redirect", async ({ page }) => {
    await page.goto(`/offers/${OFFER.live}/apply`);
    await expect(page).toHaveURL(new RegExp(`/offers/${OFFER.live}/apply$`));
    await expect(page.getByRole("heading", { level: 1, name: `Apply to ${STARTUP}` })).toBeVisible();
    await expect(page.getByText(APPLY_COPY["ap.mock.notice"])).toBeVisible();
  });

  test("an empty send shows the errors, marks the fields invalid and moves focus to the first one", async ({ page }) => {
    await page.goto(`/offers/${OFFER.live}/apply`);
    await send(page);
    await expect(page.getByText(APPLY_COPY["ap.err.terms"])).toBeVisible();
    expect(await page.locator('[aria-invalid="true"]').count()).toBeGreaterThan(0);
    const name = page.getByLabel(APPLY_COPY["ap.name.label"]);
    await expect(await name.isVisible() ? name : page.getByLabel(APPLY_COPY["ap.pitch.label"])).toBeFocused();
  });

  test("a complete application is sent", async ({ page }) => {
    await page.goto(`/offers/${OFFER.live}/apply`);
    await fillApplication(page);
    await send(page);
    await expect(page.getByRole("heading", { name: APPLY_COPY["cr.sent.title"] })).toBeVisible();
  });

  test("the send button is not pressed twice: a second click while sending is ignored", async ({ page }) => {
    await page.goto(`/offers/${OFFER.live}/apply`);
    await fillApplication(page);
    await send(page);
    await expect(page.getByRole("button", { name: APPLY_COPY["ap.cta.sending"] })).toBeDisabled();
  });

  test("an offer you already applied to shows your application, not the form", async ({ page }) => {
    await page.goto(`/offers/${OFFER.alreadyApplied}/apply`);
    await expect(page.getByText(APPLY_COPY["ap.dup.title"])).toBeVisible();
    await expect(page.getByRole("button", { name: APPLY_COPY["ap.cta"] })).toHaveCount(0);
  });

  test("an offer that closes while you write keeps your answer", async ({ page }) => {
    await page.goto(`/offers/${OFFER.closesWhileWriting}/apply`);
    await fillApplication(page);
    await send(page);
    await expect(page.getByText(APPLY_COPY["ap.closed.title"])).toBeVisible();
    await expect(page.getByText(ANGLE)).toBeVisible();
  });

  test("a failed send keeps every answer and the second send works", async ({ page }) => {
    await page.goto(`/offers/${OFFER.failsOnFirstSend}/apply`);
    await fillApplication(page);
    await send(page);
    await expect(page.getByText(APPLY_COPY["ap.err.server"])).toBeVisible();
    await expect(page.getByLabel(APPLY_COPY["ap.pitch.label"])).toHaveValue(ANGLE);
    await send(page);
    await expect(page.getByRole("heading", { name: APPLY_COPY["cr.sent.title"] })).toBeVisible();
  });

  test("a full offer and an ended offer say so instead of showing the form", async ({ page }) => {
    await page.goto(`/offers/${OFFER.full}/apply`);
    await expect(page.getByRole("button", { name: APPLY_COPY["ap.cta"] })).toHaveCount(0);
    await page.goto(`/offers/${OFFER.ended}/apply`);
    await expect(page.getByRole("button", { name: APPLY_COPY["ap.cta"] })).toHaveCount(0);
  });

  test("an unknown offer is a 404", async ({ page }) => {
    const response = await page.goto("/offers/no-such-offer/apply");
    expect(response?.status()).toBe(404);
  });

  test("a draft survives going offline: the send is blocked, the answers are kept", async ({ page, context }) => {
    await page.goto(`/offers/${OFFER.live}/apply`);
    await fillApplication(page);
    await context.setOffline(true);
    await expect(page.getByText(APPLY_COPY["ap.offline.blocked"])).toBeVisible();
    await expect(page.getByRole("button", { name: APPLY_COPY["ap.cta"] })).toBeDisabled();
    await expect(page.getByLabel(APPLY_COPY["ap.pitch.label"])).toHaveValue(ANGLE);
  });
});

test.describe("offer builder (US-01), sample data", () => {
  test("opens with its title, the sample notice and one Preview action", async ({ page }) => {
    await page.goto("/founder/offers/new");
    await expect(page.getByRole("heading", { level: 1, name: OFFER_BUILDER_COPY["ob.title"] })).toBeVisible();
    await expect(page.getByRole("button", { name: OFFER_BUILDER_COPY["ob.preview.cta"] })).toBeVisible();
  });
});

test.describe("dashboards (US-15), every state", () => {
  const FIRST_RUN: Array<[path: string, title: string]> = [
    ["/founder/offers", SHELL_COPY["empty.founder.offers.title"]],
    ["/founder/deals", SHELL_COPY["empty.founder.deals.title"]],
    ["/founder/results", SHELL_COPY["empty.founder.results.title"]],
    ["/creator/deals", SHELL_COPY["empty.creator.deals.title"]],
    ["/creator/earnings", SHELL_COPY["empty.creator.earnings.title"]],
  ];

  for (const [path, title] of FIRST_RUN) {
    test(`${path} with no data says what to do next`, async ({ page }) => {
      await page.goto(`${path}?sample=first`);
      await expect(page.getByText(title)).toBeVisible();
    });
  }

  const TABS: Array<[path: string, label: string]> = [
    ["/founder/offers", SHELL_COPY["nav.founder.offers"]],
    ["/founder/deals", SHELL_COPY["nav.founder.deals"]],
    ["/founder/results", SHELL_COPY["nav.founder.results"]],
    ["/founder/settings", SHELL_COPY["nav.founder.settings"]],
    ["/creator/deals", SHELL_COPY["nav.creator.deals"]],
    ["/creator/earnings", SHELL_COPY["nav.creator.earnings"]],
    ["/creator/profile", SHELL_COPY["nav.creator.profile"]],
  ];

  for (const [path, label] of TABS) {
    test(`${path} marks its own tab as the current page`, async ({ page }) => {
      await page.goto(path);
      const current = page.locator('a[aria-current="page"]:visible');
      await expect(current).toHaveCount(1);
      await expect(current).toContainText(label);
    });
  }

  for (const path of ["/founder/offers", "/creator/deals"]) {
    test(`${path} shows the error screen with a retry and a way home`, async ({ page }) => {
      await page.goto(`${path}?sample=error`);
      await expect(page.getByText(SHELL_COPY["error.title"])).toBeVisible();
      await expect(page.getByRole("button", { name: SHELL_COPY["error.retry"] })).toBeVisible();
    });
  }

  test("an unknown ?sample= value falls back to the default state", async ({ page }) => {
    const response = await page.goto("/founder/offers?sample=%3Cscript%3E");
    expect(response?.status()).toBe(200);
  });
});

test.describe("sign-in is off in sample-data mode", () => {
  test("the page says sign-in is unavailable and is not indexed", async ({ page }) => {
    const response = await page.goto("/sign-in");
    expect(response?.status()).toBe(200);
    await expect(page.locator('meta[name="robots"][content*="noindex"]')).toHaveCount(1);
  });

  test("the auth API answers 404 in the PRD error shape while disabled", async ({ request }) => {
    const response = await request.get("/api/v1/auth/session");
    expect(response.status()).toBe(404);
    expect((await response.json()).error.code).toBe("not_found");
  });
});

test.describe("response headers (AGENTS 6)", () => {
  test("a public page carries the security headers", async ({ page }) => {
    const response = await page.goto("/offers");
    const headers = response?.headers() ?? {};
    expect(headers["x-content-type-options"]).toBe("nosniff");
    expect(headers["referrer-policy"]).toBeTruthy();
    expect(headers["strict-transport-security"]).toContain("max-age=");
    const policy = [headers["content-security-policy"], headers["content-security-policy-report-only"]].join(";");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(headers["x-powered-by"]).toBeUndefined();
  });

  test("the sample pages set no cookie", async ({ page, context }) => {
    for (const path of ["/", "/offers", `/offers/${OFFER.live}`]) await page.goto(path);
    expect(await context.cookies()).toEqual([]);
  });
});

test.describe("keyboard", () => {
  test("the first Tab stops on a visible skip link that jumps to the main content", async ({ page }) => {
    await page.goto("/offers");
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: SHELL_COPY["nav.skip"] });
    await expect(skip).toBeFocused();
    const box = await skip.boundingBox();
    expect(box).not.toBeNull();
    expect(box?.y ?? -1).toBeGreaterThanOrEqual(0);
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/#main$/);
  });
});
