import { describe, expect, it } from "vitest";
import { clientIp } from "@/server/domain/tracking/client-ip";
import { createVisitorHasher } from "@/server/tracking/visitor-hash";

const SECRET = "k".repeat(32);

describe("createVisitorHasher", () => {
  const hash = createVisitorHasher(SECRET);
  const noon = new Date("2026-12-03T12:00:00.000Z");

  it("is 64 hex characters and never contains the address", () => {
    const value = hash("203.0.113.9", noon);
    expect(value).toMatch(/^[0-9a-f]{64}$/);
    expect(value).not.toContain("203.0.113.9");
  });

  it("is the same for the same visitor all day, to the millisecond either side of midnight", () => {
    const a = hash("203.0.113.9", new Date("2026-12-03T00:00:00.000Z"));
    expect(hash("203.0.113.9", noon)).toBe(a);
    expect(hash("203.0.113.9", new Date("2026-12-03T23:59:59.999Z"))).toBe(a);
  });

  it("changes with the day, so one day's hash cannot be matched to the next", () => {
    expect(hash("203.0.113.9", new Date("2026-12-04T00:00:00.000Z"))).not.toBe(hash("203.0.113.9", noon));
  });

  it("differs per address and per secret", () => {
    expect(hash("203.0.113.10", noon)).not.toBe(hash("203.0.113.9", noon));
    expect(createVisitorHasher("z".repeat(32))("203.0.113.9", noon)).not.toBe(hash("203.0.113.9", noon));
  });

  it("hashes a missing address to one stable value rather than failing", () => {
    expect(hash("", noon)).toMatch(/^[0-9a-f]{64}$/);
  });
});

describe("clientIp", () => {
  const headers = (values: Record<string, string>) => new Headers(values);

  it("prefers the platform header, then x-forwarded-for, then x-real-ip", () => {
    expect(clientIp(headers({ "x-vercel-forwarded-for": "1.1.1.1", "x-forwarded-for": "2.2.2.2", "x-real-ip": "3.3.3.3" }))).toBe("1.1.1.1");
    expect(clientIp(headers({ "x-forwarded-for": "2.2.2.2", "x-real-ip": "3.3.3.3" }))).toBe("2.2.2.2");
    expect(clientIp(headers({ "x-real-ip": "3.3.3.3" }))).toBe("3.3.3.3");
  });

  it("takes the first address of a list", () => {
    expect(clientIp(headers({ "x-forwarded-for": " 2.2.2.2 , 10.0.0.1" }))).toBe("2.2.2.2");
  });

  it("is empty with no header, and bounded in length", () => {
    expect(clientIp(headers({}))).toBe("");
    expect(clientIp(headers({ "x-forwarded-for": "a".repeat(500) }))).toHaveLength(64);
  });
});
