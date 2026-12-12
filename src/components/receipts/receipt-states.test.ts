import { describe, expect, it } from "vitest";
import { RECEIPT_STATES, SAMPLE_PAGES } from "../../../e2e/helpers/sample-pages";
import { MOCK_RECEIPT_STATES } from "./mock-receipts";

describe("receipt review states", () => {
  it("the audited pages list exactly the states the preview route serves", () => {
    expect([...RECEIPT_STATES].sort()).toEqual([...MOCK_RECEIPT_STATES].sort());
  });
  it("every state is in the audited page list", () => {
    const paths = new Set(SAMPLE_PAGES.map((page) => page.path));
    for (const state of MOCK_RECEIPT_STATES) expect(paths.has(`/preview/receipt/${state}`)).toBe(true);
  });
});
