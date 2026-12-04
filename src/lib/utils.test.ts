import { describe, expect, it } from "vitest";
import { cn } from "./utils";

const SIZES = ["display", "title-1", "title-2", "title-3", "body-lg", "body", "label", "caption", "micro", "num-xl", "num-lg", "num"];

describe("cn (src/lib/utils)", () => {
  it("keeps a custom type size next to a colour", () => {
    expect(cn("text-label", "text-on-primary")).toBe("text-label text-on-primary");
    expect(cn("text-title-3 font-semibold", "text-ink")).toBe("text-title-3 font-semibold text-ink");
  });

  it.each(SIZES)("treats text-%s as a size, so the last size wins and colours survive", (name) => {
    expect(cn(`text-${name}`, "text-ink")).toBe(`text-${name} text-ink`);
    expect(cn("text-base", `text-${name}`)).toBe(`text-${name}`);
  });

  it("still merges two colours, keeping the last", () => {
    expect(cn("text-ink", "text-brand")).toBe("text-brand");
  });

  it("treats our shadows as one group", () => {
    expect(cn("shadow-key", "shadow-float")).toBe("shadow-float");
  });

  it("drops falsy values", () => {
    expect(cn("a", false, null, undefined, "b")).toBe("a b");
  });
});
