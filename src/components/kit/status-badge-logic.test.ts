import { describe, expect, it } from "vitest";
import { countWords, resolveStatusLabel } from "./status-badge-logic";

describe("countWords", () => {
  it("counts words and ignores extra whitespace", () => {
    expect(countWords("")).toBe(0);
    expect(countWords("   ")).toBe(0);
    expect(countWords("Awaiting  founder review")).toBe(3);
  });
});

describe("resolveStatusLabel", () => {
  it("uses the tone label when none is given", () => {
    expect(resolveStatusLabel("verified")).toBe("Verified");
    expect(resolveStatusLabel("provisional")).toBe("Provisional");
    expect(resolveStatusLabel("disputed")).toBe("Disputed");
  });

  it("accepts a custom label of up to three words", () => {
    expect(resolveStatusLabel("provisional", "Awaiting founder review")).toBe("Awaiting founder review");
  });

  it("trims a custom label", () => {
    expect(resolveStatusLabel("verified", "  Settled ")).toBe("Settled");
  });

  it("falls back to the tone label for a label over three words", () => {
    expect(resolveStatusLabel("provisional", "Waiting on the founder now")).toBe("Provisional");
  });

  it("falls back to the tone label for an empty label so a status is never unlabelled", () => {
    expect(resolveStatusLabel("disputed", "  ")).toBe("Disputed");
  });
});
