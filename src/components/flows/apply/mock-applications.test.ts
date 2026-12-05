import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MOCK_OFFERS } from "@/components/offers/mock-offers";
import type { ApplyDraft } from "./apply-draft";
import { mockExistingApplication, mockSubmitApplication, SAMPLE_CONTEXT } from "./mock-applications";

const VALID: ApplyDraft = {
  pitch: "I'd show it working on a real project.",
  angleIndex: null,
  angleChosen: true,
  usesProduct: "yes",
  usesNote: "",
  platform: "youtube",
  handle: "creator",
  workLinks: ["https://example.com/work"],
  formats: [],
  audienceCountries: [],
  activeDeals: null,
  comprehensionNote: "",
  displayName: "Ada Quill",
  termsAccepted: true,
  adultAttested: true,
};

async function submit(slug: string, draft: ApplyDraft = VALID, attempt = 1) {
  const pending = mockSubmitApplication(slug, draft, SAMPLE_CONTEXT, attempt);
  await vi.runAllTimersAsync();
  return pending;
}

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("mock applications", () => {
  it("only references sample offers that exist", () => {
    const slugs = new Set(MOCK_OFFERS.map((item) => item.offer.slug));
    for (const slug of ["lumen-forms-short-clips", "tidepool-dashboard-walkthrough", "pocketbook-cli-review"]) {
      expect(slugs.has(slug)).toBe(true);
    }
  });

  it("knows the one existing application", () => {
    expect(mockExistingApplication("lumen-forms-short-clips")?.sentOn).toBe("2026-12-02");
    expect(mockExistingApplication("northwind-notes-launch-video")).toBeNull();
  });

  it("sends an ordinary offer", async () => {
    expect(await submit("northwind-notes-launch-video")).toEqual({ ok: true });
  });

  it("revalidates like the client does, including the 18+ attestation", async () => {
    expect(await submit("northwind-notes-launch-video", { ...VALID, pitch: "" })).toMatchObject({
      ok: false,
      reason: "invalid",
    });
    expect(await submit("northwind-notes-launch-video", { ...VALID, adultAttested: false })).toMatchObject({
      ok: false,
      reason: "invalid",
      errors: { adult: "ap.err.adult" },
    });
  });

  it("refuses a second application to the same offer", async () => {
    expect(await submit("lumen-forms-short-clips")).toMatchObject({
      ok: false,
      reason: "duplicate",
      existing: { sentOn: "2026-12-02" },
    });
  });

  it("reports an offer that closed while writing", async () => {
    expect(await submit("tidepool-dashboard-walkthrough")).toEqual({ ok: false, reason: "closed" });
  });

  it("fails the first send on one offer and works on the retry", async () => {
    expect(await submit("pocketbook-cli-review", VALID, 1)).toEqual({ ok: false, reason: "error" });
    expect(await submit("pocketbook-cli-review", VALID, 2)).toEqual({ ok: true });
  });
});
