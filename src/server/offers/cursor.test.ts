import { describe, expect, it } from "vitest";
import { decodeCursor, encodeCursor } from "@/server/offers/cursor";

const ID = "33333333-3333-4333-8333-333333333333";

describe("cursor", () => {
  it("round-trips a position exactly", () => {
    const cursor = { createdAt: new Date("2026-12-02T10:15:30.123Z"), id: ID };
    const decoded = decodeCursor(encodeCursor(cursor));
    expect(decoded?.id).toBe(ID);
    expect(decoded?.createdAt.toISOString()).toBe("2026-12-02T10:15:30.123Z");
  });

  it("is URL safe", () => {
    expect(encodeCursor({ createdAt: new Date(), id: ID })).toMatch(/^[A-Za-z0-9_-]+$/);
  });

  it.each([
    ["", "empty"],
    ["not a cursor", "plain text"],
    ["%%%", "not base64"],
    [Buffer.from("null").toString("base64url"), "json null"],
    [Buffer.from("[]").toString("base64url"), "json array"],
    [Buffer.from(JSON.stringify({ c: "yesterday", i: ID })).toString("base64url"), "bad date"],
    [Buffer.from(JSON.stringify({ c: "2026-12-02", i: ID })).toString("base64url"), "date that is not the exact ISO form"],
    [Buffer.from(JSON.stringify({ c: "2026-12-02T10:15:30.123Z", i: "1 OR 1=1" })).toString("base64url"), "id that is not a uuid"],
    [Buffer.from(JSON.stringify({ c: 5, i: ID })).toString("base64url"), "date as a number"],
    [Buffer.from(JSON.stringify({ c: "2026-12-02T10:15:30.123Z" })).toString("base64url"), "missing id"],
  ])("rejects %j (%s)", (value) => {
    expect(decodeCursor(value)).toBeNull();
  });
});
