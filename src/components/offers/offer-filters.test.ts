import { describe, expect, it } from "vitest";
import { payBucketLabel } from "./filter-labels";
import { MOCK_OFFERS } from "./mock-offers";
import {
  activeFilterCount,
  formatsOf,
  listBoard,
  matchesFilters,
  NO_FILTERS,
  PAY_BUCKETS,
  parseFilters,
  payRange,
  toggleFilter,
  toQuery,
  type BoardFilters,
} from "./offer-filters";

const FORMATS = formatsOf(MOCK_OFFERS);

function filters(patch: Partial<BoardFilters>): BoardFilters {
  return { ...NO_FILTERS, ...patch };
}

function slugs(list: ReturnType<typeof listBoard>): string[] {
  return list.map(({ offer }) => offer.slug);
}

describe("parseFilters", () => {
  it("reads known values", () => {
    expect(parseFilters({ format: "video", pay: "mid", objective: "trials", rights: "ads" }, FORMATS)).toEqual({
      format: "Video",
      pay: "mid",
      objective: "trials",
      rights: "ads",
    });
  });

  it("ignores unknown, empty and repeated values instead of trusting them", () => {
    expect(
      parseFilters({ format: "<script>", pay: "huge", objective: "sales", rights: ["ads", "none"], extra: "x" }, FORMATS),
    ).toEqual(filters({ rights: "ads" }));
    expect(parseFilters({ format: "", pay: " " }, FORMATS)).toEqual(NO_FILTERS);
    expect(parseFilters({}, FORMATS)).toEqual(NO_FILTERS);
  });

  it("matches the format without regard to case", () => {
    expect(parseFilters({ format: "SHORT VIDEO" }, FORMATS).format).toBe("Short video");
  });
});

describe("URL state", () => {
  it("round-trips through a query string", () => {
    const original = filters({ format: "Short video", pay: "low", objective: "ugc_assets", rights: "ads" });
    const query = toQuery(original);
    const params = Object.fromEntries(new URLSearchParams(query.slice(1)));
    expect(parseFilters(params, FORMATS)).toEqual(original);
  });

  it("is empty with no filters, so the plain board URL stays clean", () => {
    expect(toQuery(NO_FILTERS)).toBe("");
  });

  it("toggles a filter on and off and leaves the others alone", () => {
    const on = toggleFilter(NO_FILTERS, "pay", "mid");
    expect(on.pay).toBe("mid");
    expect(toggleFilter(on, "pay", "mid")).toEqual(NO_FILTERS);
    expect(toggleFilter(on, "pay", "high").pay).toBe("high");
    expect(toggleFilter(filters({ rights: "ads" }), "pay", "low")).toEqual(filters({ rights: "ads", pay: "low" }));
  });

  it("counts active filters", () => {
    expect(activeFilterCount(NO_FILTERS)).toBe(0);
    expect(activeFilterCount(filters({ pay: "low", rights: "none" }))).toBe(2);
  });
});

describe("pay buckets", () => {
  it("cover every amount from zero up exactly once, with no gap or overlap", () => {
    for (const cents of [0, 1, 9999, 10000, 10001, 24999, 25000, 25001, 1_000_000]) {
      const hits = PAY_BUCKETS.filter(
        (bucket) => cents >= bucket.minCents && (bucket.belowCents === null || cents < bucket.belowCents),
      );
      expect(hits).toHaveLength(1);
    }
  });

  it("are labelled with two decimals", () => {
    expect(PAY_BUCKETS.map(payBucketLabel)).toEqual(["Under $100.00", "$100.00 to $249.99", "$250.00 and up"]);
  });

  it("put a boundary amount in the upper bucket", () => {
    const at = (payCents: number) => ({ publishedAt: "2026-01-01", offer: { ...MOCK_OFFERS[0]!.offer, payCents } });
    expect(matchesFilters(at(10000), filters({ pay: "mid" }))).toBe(true);
    expect(matchesFilters(at(9999), filters({ pay: "mid" }))).toBe(false);
    expect(matchesFilters(at(25000), filters({ pay: "high" }))).toBe(true);
  });

  it("never match an offer with no pay set", () => {
    const unset = { publishedAt: "2026-01-01", offer: { ...MOCK_OFFERS[0]!.offer, payCents: null } };
    for (const bucket of PAY_BUCKETS) expect(matchesFilters(unset, filters({ pay: bucket.id }))).toBe(false);
  });
});

describe("listBoard", () => {
  it("lists live offers newest first and full offers last, and leaves ended offers off the board", () => {
    const list = listBoard(MOCK_OFFERS, NO_FILTERS);
    const statuses = list.map(({ offer }) => offer.status);
    expect(statuses).not.toContain("ended");
    expect(statuses.lastIndexOf("live")).toBeLessThan(statuses.indexOf("full"));
    const live = list.filter(({ offer }) => offer.status === "live");
    expect(live.map((item) => item.publishedAt)).toEqual([...live.map((item) => item.publishedAt)].sort().reverse());
  });

  it("filters by each field", () => {
    expect(slugs(listBoard(MOCK_OFFERS, filters({ objective: "ugc_assets" })))).toEqual(["lumen-forms-short-clips"]);
    expect(slugs(listBoard(MOCK_OFFERS, filters({ rights: "ads" })))).toEqual(["lumen-forms-short-clips"]);
    expect(slugs(listBoard(MOCK_OFFERS, filters({ format: "Newsletter mention" })))).toEqual(["pocketbook-cli-review"]);
    expect(slugs(listBoard(MOCK_OFFERS, filters({ pay: "low" })))).toEqual([
      "pocketbook-cli-review",
      "brightleaf-habits-affiliate",
    ]);
  });

  it("combines filters with AND", () => {
    expect(slugs(listBoard(MOCK_OFFERS, filters({ objective: "trials", pay: "high" })))).toEqual([
      "northwind-notes-launch-video",
    ]);
    expect(listBoard(MOCK_OFFERS, filters({ objective: "ugc_assets", pay: "high" }))).toEqual([]);
  });

  it("is a stable, pure function of its input", () => {
    const before = JSON.stringify(MOCK_OFFERS);
    expect(slugs(listBoard(MOCK_OFFERS, NO_FILTERS))).toEqual(slugs(listBoard(MOCK_OFFERS, NO_FILTERS)));
    expect(JSON.stringify(MOCK_OFFERS)).toBe(before);
  });

  it("returns nothing for an empty source", () => {
    expect(listBoard([], NO_FILTERS)).toEqual([]);
  });
});

describe("payRange (FES-001 section 17.12)", () => {
  it("comes only from live offers", () => {
    expect(payRange(MOCK_OFFERS)).toEqual({ minCents: 5000, maxCents: 35000 });
  });

  it("is hidden with fewer than three live offers", () => {
    const live = MOCK_OFFERS.filter(({ offer }) => offer.status === "live");
    expect(payRange(live.slice(0, 2))).toBeNull();
    expect(payRange(live.slice(0, 3))).not.toBeNull();
    expect(payRange([])).toBeNull();
  });

  it("ignores full and ended offers", () => {
    const filled = MOCK_OFFERS.filter(({ offer }) => offer.status !== "live");
    expect(payRange(filled)).toBeNull();
  });
});

describe("formatsOf", () => {
  it("lists each format once, sorted, with its first spelling", () => {
    expect(FORMATS).toEqual(["Newsletter mention", "Post", "Short video", "Video"]);
  });
});
