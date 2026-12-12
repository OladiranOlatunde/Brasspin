import { afterEach, describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/auth", () => ({ getSession: async () => null }));

import OfferPage from "@/app/(public)/offers/[slug]/page";
import OffersPage from "@/app/(public)/offers/page";
import ApplyPage from "@/app/(flow)/offers/[slug]/apply/page";
import { MOCK_OFFERS } from "@/components/offers/mock-offers";

// Founder decision 2 (5 Dec 2026): with the flags off, the board and the apply page do not exist.
const slug = MOCK_OFFERS[0]?.offer.slug ?? "";
const notFound = (error: unknown) => String((error as { digest?: string }).digest ?? "").includes("404");

describe("flag gating of the board and apply pages", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("/offers is a 404 while BOARD_ENABLED is off (unset, empty or anything but true)", async () => {
    for (const value of [undefined, "", "false", "1", "TRUE"]) {
      vi.stubEnv("BOARD_ENABLED", value as string);
      vi.spyOn(console, "warn").mockImplementation(() => {});
      await expect(OffersPage({ searchParams: Promise.resolve({}) })).rejects.toSatisfy(notFound);
    }
  });

  it("/offers/[slug] is a 404 while BOARD_ENABLED is off", async () => {
    vi.stubEnv("BOARD_ENABLED", "");
    await expect(OfferPage({ params: Promise.resolve({ slug }) })).rejects.toSatisfy(notFound);
  });

  it("the apply page is a 404 while APPLICATIONS_ENABLED is off, even with the board on", async () => {
    vi.stubEnv("BOARD_ENABLED", "true");
    vi.stubEnv("APPLICATIONS_ENABLED", "");
    await expect(ApplyPage({ params: Promise.resolve({ slug }) })).rejects.toSatisfy(notFound);
  });

  it("the board renders when BOARD_ENABLED is exactly true", async () => {
    vi.stubEnv("BOARD_ENABLED", "true");
    await expect(OffersPage({ searchParams: Promise.resolve({}) })).resolves.toBeTruthy();
  });
});
