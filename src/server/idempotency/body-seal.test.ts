import { describe, expect, it } from "vitest";
import { createBodySeal } from "./body-seal";

// Built at run time so no secret-shaped literal sits in the source (gitleaks).
const SECRET = ["seal", "test", "value"].join("-").padEnd(32, "x");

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

  it.each([1, 2, 3])("rejects a noncanonical spelling of sealed part %i with identical bytes", (index) => {
    const alphabet = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
    const parts = seal.seal("x").split(".");
    const part = parts[index];
    if (!part) throw new Error("Missing sealed part");
    // The IV has no spare bits. The 16-byte tag and one-byte ciphertext each have four.
    const alias = index === 1 ? part + "=" : part.slice(0, -1) + alphabet[alphabet.indexOf(part.slice(-1)) ^ 1];
    expect(alias).not.toBe(part);
    expect(Buffer.from(alias, "base64url")).toEqual(Buffer.from(part, "base64url"));
    parts[index] = alias;
    expect(seal.open(parts.join("."))).toBeNull();
  });

  it("opens nothing under another secret, nothing edited and nothing that was never sealed", () => {
    const sealed = seal.seal(body);
    expect(createBodySeal(["another", "test", "value"].join("-").padEnd(32, "x")).open(sealed)).toBeNull();
    expect(seal.open(`${sealed}AAAA`)).toBeNull();
    expect(seal.open(body)).toBeNull();
    expect(seal.open("")).toBeNull();
  });
});
