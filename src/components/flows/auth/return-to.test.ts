import { describe, expect, it } from "vitest";
import { safeReturnTo } from "./return-to";

describe("safeReturnTo", () => {
  it("keeps the invite page, so signing in comes back to the invitation", () => {
    expect(safeReturnTo("/invite/abc_DEF-123")).toBe("/invite/abc_DEF-123");
    expect(safeReturnTo("//invite/abc")).toBeNull();
  });

  it.each([
    ["/offers/northwind-notes-launch-video/apply", "/offers/northwind-notes-launch-video/apply"],
    ["/offers", "/offers"],
    ["/founder/offers/new", "/founder/offers/new"],
    ["/creator/deals?tab=active", "/creator/deals?tab=active"],
  ])("keeps %s", (input, expected) => {
    expect(safeReturnTo(input)).toBe(expected);
  });

  it.each([
    ["an absolute URL", "https://evil.example/offers"],
    ["a protocol-relative URL", "//evil.example/offers"],
    ["a backslash trick", "/\\evil.example"],
    ["a javascript URL", "javascript:alert(1)"],
    ["a data URL", "data:text/html,<script>alert(1)</script>"],
    ["a path outside the allowed sections", "/api/v1/auth/signout"],
    ["the sign-in page itself", "/sign-in"],
    ["a control character", "/offers/\n"],
    ["a path that escapes the section", "/offers/../api/v1/offers"],
    ["an empty string", ""],
    ["a very long string", `/offers/${"a".repeat(400)}`],
  ])("drops %s", (_name, input) => {
    expect(safeReturnTo(input)).toBeNull();
  });

  it("drops a missing value", () => {
    expect(safeReturnTo(null)).toBeNull();
    expect(safeReturnTo(undefined)).toBeNull();
  });
});
