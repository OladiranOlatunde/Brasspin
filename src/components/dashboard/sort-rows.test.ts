import { describe, expect, it } from "vitest";
import type { DealRow } from "./deal-types";
import { sortRows } from "./sort-rows";

function row(id: string, kind: "application" | "deal", status: string, updatedOn: string): DealRow {
  return { id, kind, status, offerTitle: "o", counterpart: "c", payCents: 100, updatedOn, href: "/x" } as DealRow;
}

const ids = (rows: readonly DealRow[]) => rows.map((r) => r.id);

describe("sortRows", () => {
  const rows = [
    row("done", "deal", "completed", "2026-12-02"),
    row("app", "application", "submitted", "2026-11-30"),
    row("review", "deal", "awaiting_founder_review", "2026-12-01"),
    row("measuring", "deal", "measuring", "2026-12-03"),
  ];

  it("puts what waits on the founder first, newest first within each group", () => {
    expect(ids(sortRows("founder", rows))).toEqual(["review", "app", "measuring", "done"]);
  });

  it("uses the creator's point of view for the creator", () => {
    const creatorRows = [row("a", "deal", "measuring", "2026-12-03"), row("b", "deal", "active", "2026-11-01")];
    expect(ids(sortRows("creator", creatorRows))).toEqual(["b", "a"]);
  });

  it("is stable on ties and does not change its input", () => {
    const tied = [row("b", "deal", "completed", "2026-12-01"), row("a", "deal", "completed", "2026-12-01")];
    const copy = [...tied];
    expect(ids(sortRows("founder", tied))).toEqual(["a", "b"]);
    expect(tied).toEqual(copy);
  });
});
