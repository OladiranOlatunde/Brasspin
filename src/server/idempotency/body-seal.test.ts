import { describe, expect, it } from "vitest";
import { createBodySeal } from "./body-seal";

const SECRET = "seal-test-secret-0123456789abcdef";

describe("createBodySeal", () => {
  const seal = createBodySeal(SECRET);
  const body = JSON.stringify({ private_link_path: "/invite/abcdefghijklmnopqrstuvwxyz0123456789ABCDEFG" });

  it("round-trips, and the sealed text does not contain the plain text", () => {
    const sealed = seal.seal(body);
    expect(sealed).not.toContain("invite/");
    expect(sealed).not.toContain("private_link_path");
    expect(seal.open(sealed)).toBe(body);
  });

  it("seals the same text differently each time", () => {
    expect(seal.seal(body)).not.toBe(seal.seal(body));
  });

  it("opens nothing under another secret, nothing edited and nothing that was never sealed", () => {
    const sealed = seal.seal(body);
    expect(createBodySeal("another-secret-0123456789abcdef!").open(sealed)).toBeNull();
    expect(seal.open(`${sealed.slice(0, -2)}AA`)).toBeNull();
    expect(seal.open(body)).toBeNull();
    expect(seal.open("")).toBeNull();
  });
});
