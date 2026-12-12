// @vitest-environment jsdom
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { createElement, type ComponentType, type ReactElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { beforeAll, afterAll, describe, expect, it, vi } from "vitest";
import { auditDocument } from "../../e2e/helpers/audit-document";

import MarketingLayout from "@/app/(marketing)/layout";
import HomePage from "@/app/(marketing)/page";
import PublicLayout from "@/app/(public)/layout";
import PublicNotFound from "@/app/(public)/not-found";
import OffersPage from "@/app/(public)/offers/page";
import OfferPage from "@/app/(public)/offers/[slug]/page";
import FlowLayout from "@/app/(flow)/layout";
import ApplyPage from "@/app/(flow)/offers/[slug]/apply/page";
import NewOfferPage from "@/app/(flow)/founder/offers/new/page";
import SignInPage from "@/app/(flow)/sign-in/page";
import FounderLayout from "@/app/(app)/founder/layout";
import FounderOffersPage from "@/app/(app)/founder/offers/page";
import FounderDealsPage from "@/app/(app)/founder/deals/page";
import FounderResultsPage from "@/app/(app)/founder/results/page";
import FounderSettingsPage from "@/app/(app)/founder/settings/page";
import CreatorLayout from "@/app/(app)/creator/layout";
import CreatorDealsPage from "@/app/(app)/creator/deals/page";
import CreatorEarningsPage from "@/app/(app)/creator/earnings/page";
import CreatorProfilePage from "@/app/(app)/creator/profile/page";

/**
 * The structural audit of e2e/helpers/audit-document.ts, run now against the real server-rendered sample pages inside
 * their real layouts (jsdom, no browser). It proves headings, landmarks, names, ids and references. It cannot prove
 * contrast, focus order, target size or anything that needs layout: those need the browser run (e2e/a11y.spec.ts) and
 * axe.
 */

vi.mock("@/auth", () => ({ getSession: vi.fn(async () => null) }));
vi.mock("@/components/offers/load-offer", async () => {
  const { findMockOffer } = await import("@/components/offers/mock-offers");
  return {
    loadOffer: async (slug: string) => {
      const found = findMockOffer(slug);
      return found ? { state: "ready", offer: found.offer } : { state: "missing" };
    },
  };
});
vi.mock("next/navigation", () => ({
  usePathname: () => "/offers",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), refresh: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
  redirect: (url: string) => {
    throw new Error(`REDIRECT:${url}`);
  },
}));

type Layout = ComponentType<{ children: ReactNode }>;

function pageIn(layout: Layout | null, content: ReactElement): Document {
  const tree = layout ? createElement(layout, null, content) : content;
  const markup = renderToStaticMarkup(tree);
  return new DOMParser().parseFromString(
    `<!doctype html><html lang="en"><head><title>Sample</title></head><body>${markup}</body></html>`,
    "text/html",
  );
}

const slugParams = (slug: string) => ({ params: Promise.resolve({ slug }) });
const noParams = { searchParams: Promise.resolve({}) };

type Case = [name: string, build: () => Promise<Document> | Document];

// A page may be an async server component, so it is called and awaited, never rendered as a bare element.
type AnyPage = (props: unknown) => ReactElement | Promise<ReactElement>;
const scenario = (sample: string) => ({ searchParams: Promise.resolve({ sample }) });

// The dashboards pick their state from ?sample= (src/components/dashboard/sample.ts). "error" throws into error.tsx.
const DASHBOARDS: Array<[string, Layout, AnyPage]> = [
  ["founder offers", FounderLayout, FounderOffersPage as AnyPage],
  ["founder deals", FounderLayout, FounderDealsPage as AnyPage],
  ["founder results", FounderLayout, FounderResultsPage as AnyPage],
  ["founder settings", FounderLayout, FounderSettingsPage as AnyPage],
  ["creator deals", CreatorLayout, CreatorDealsPage as AnyPage],
  ["creator earnings", CreatorLayout, CreatorEarningsPage as AnyPage],
  ["creator profile", CreatorLayout, CreatorProfilePage as AnyPage],
];
const SCENARIOS = ["busy", "waiting", "quiet", "first"] as const;

const CASES: Case[] = [
  ["marketing home", () => pageIn(MarketingLayout, createElement(HomePage))],
  ["board", async () => pageIn(PublicLayout, await OffersPage(noParams))],
  ["board, filtered to nothing", async () => pageIn(PublicLayout, await OffersPage({ searchParams: Promise.resolve({ format: "no-such-format" }) }))],
  ["offer, live", async () => pageIn(PublicLayout, await OfferPage(slugParams("northwind-notes-launch-video")))],
  ["offer, full", async () => pageIn(PublicLayout, await OfferPage(slugParams("quillstack-editor-demo")))],
  ["offer, ended", async () => pageIn(PublicLayout, await OfferPage(slugParams("ferrous-ai-changelog-thread")))],
  // Next's global not-found boundary is outside the route-group layout; the component supplies its own main landmark.
  ["offer not found", () => pageIn(null, createElement(PublicNotFound))],
  ["apply, live", async () => pageIn(FlowLayout, await ApplyPage(slugParams("northwind-notes-launch-video")))],
  ["apply, already applied", async () => pageIn(FlowLayout, await ApplyPage(slugParams("lumen-forms-short-clips")))],
  ["apply, full", async () => pageIn(FlowLayout, await ApplyPage(slugParams("quillstack-editor-demo")))],
  ["apply, ended", async () => pageIn(FlowLayout, await ApplyPage(slugParams("ferrous-ai-changelog-thread")))],
  ["offer builder", () => pageIn(FlowLayout, createElement(NewOfferPage))],
  ["sign-in, unavailable", async () => pageIn(FlowLayout, await SignInPage(noParams))],
  ...DASHBOARDS.flatMap(([name, layout, page]): Case[] =>
    SCENARIOS.map((sample): Case => [`${name}, ${sample}`, async () => pageIn(layout, await page(scenario(sample)))]),
  ),
];

const OPTIONS = { requireLang: true, requireTitle: true, requireMain: true, requireViewport: false };

// The board and apply pages are flag-gated (founder decision 2); audit them with the flags on.
beforeAll(() => {
  vi.stubEnv("BOARD_ENABLED", "true");
  vi.stubEnv("APPLICATIONS_ENABLED", "true");
});
afterAll(() => vi.unstubAllEnvs());

describe("sample pages: structural accessibility audit of the real server-rendered markup", () => {
  it.each(CASES)("%s has no structural violations", async (_name, build) => {
    expect(auditDocument(await build(), OPTIONS)).toEqual([]);
  });
});

describe("root layout", () => {
  const source = readFileSync(join(process.cwd(), "src", "app", "layout.tsx"), "utf8");

  it("declares the page language", () => {
    expect(source).toMatch(/<html[^>]*\blang=/);
  });

  it("does not block zoom", () => {
    expect(source).not.toMatch(/user-scalable|maximumScale|maximum-scale/);
  });
});
