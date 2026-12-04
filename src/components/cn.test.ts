import { describe, expect, it } from "vitest";
import { cn } from "./cn";

describe("cn", () => {
  it("keeps a custom type size next to a colour", () => {
    expect(cn("text-label", "text-on-primary")).toBe("text-label text-on-primary");
    expect(cn("text-title-3 font-semibold", "text-ink")).toBe("text-title-3 font-semibold text-ink");
    expect(cn("text-micro", "text-verified-ink")).toBe("text-micro text-verified-ink");
    expect(cn("text-num-lg", "text-ink")).toBe("text-num-lg text-ink");
  });

  it.each(["display", "title-1", "title-2", "title-3", "body-lg", "body", "label", "caption", "micro", "num-xl", "num-lg", "num"])(
    "treats text-%s as a size, so the last size wins and colours survive",
    (name) => {
      expect(cn(`text-${name}`, "text-ink")).toContain(`text-${name}`);
      expect(cn("text-caption", `text-${name}`)).toBe(name === "caption" ? "text-caption" : `text-${name}`);
    },
  );

  it("still merges two colours, keeping the last", () => {
    expect(cn("text-ink", "text-brand")).toBe("text-brand");
    expect(cn("bg-surface", "bg-sunken")).toBe("bg-sunken");
  });

  it("still merges two sizes, keeping the last", () => {
    expect(cn("text-base", "text-body")).toBe("text-body");
  });

  it("keeps a responsive size alongside a base size", () => {
    expect(cn("text-base", "md:text-body", "text-ink")).toBe("text-base md:text-body text-ink");
  });

  it("treats our shadows as one group", () => {
    expect(cn("shadow-key", "shadow-float")).toBe("shadow-float");
  });

  it("drops falsy values", () => {
    expect(cn("a", false, null, undefined, "b")).toBe("a b");
  });
});
