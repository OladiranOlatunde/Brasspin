import { describe, expect, it } from "vitest";
import { fillCopy } from "./fill-copy";

describe("fillCopy", () => {
  it("fills named placeholders", () => {
    expect(fillCopy("{n} of 8 ready", { n: 5 })).toBe("5 of 8 ready");
    expect(fillCopy("Most you could pay: {amount}", { amount: "$600.00" })).toBe("Most you could pay: $600.00");
  });

  it("fills a placeholder used twice", () => {
    expect(fillCopy("{a} and {a}", { a: "x" })).toBe("x and x");
  });

  it("leaves an unknown placeholder visible rather than printing undefined", () => {
    expect(fillCopy("Hello {name}", {})).toBe("Hello {name}");
  });

  it("does not interpret values as templates", () => {
    expect(fillCopy("{a}", { a: "{b}", b: "no" })).toBe("{b}");
  });

  it("returns text without placeholders unchanged", () => {
    expect(fillCopy("Saved just now", { n: 1 })).toBe("Saved just now");
  });
});
