import { describe, expect, it } from "vitest";
import { buttonStyles, type ButtonVariant } from "./button-styles";

const variants: ButtonVariant[] = ["primary", "secondary", "ghost", "destructive"];

describe("buttonStyles", () => {
  it("makes the primary button ink with the on-primary label and the key highlight", () => {
    const classes = buttonStyles({ variant: "primary" });
    expect(classes).toContain("bg-primary");
    expect(classes).toContain("text-on-primary");
    expect(classes).toContain("shadow-key");
  });

  it.each(variants)("%s: keeps the label type size next to its text colour", (variant) => {
    expect(buttonStyles({ variant })).toContain("text-label");
    expect(buttonStyles({ variant, inactive: true })).toContain("text-label");
  });

  it("defaults to the primary variant", () => {
    expect(buttonStyles()).toBe(buttonStyles({ variant: "primary" }));
  });

  it("styles secondary with a field-edge border on surface", () => {
    const classes = buttonStyles({ variant: "secondary" });
    expect(classes).toContain("border-field-edge");
    expect(classes).toContain("bg-surface");
  });

  it("styles destructive as disputed text with a disputed border, not a fill", () => {
    const classes = buttonStyles({ variant: "destructive" });
    expect(classes).toContain("text-disputed");
    expect(classes).toContain("border-disputed");
    expect(classes).toContain("bg-surface");
  });

  it.each(variants)("%s: keeps a 44px touch target", (variant) => {
    expect(buttonStyles({ variant })).toContain("min-h-11");
  });

  it.each(variants)("%s: inactive uses disabled text, a not-allowed cursor and no press feedback", (variant) => {
    const classes = buttonStyles({ variant, inactive: true });
    expect(classes).toContain("text-ink-disabled");
    expect(classes).toContain("cursor-not-allowed");
    expect(classes).not.toContain("press");
    expect(classes).not.toContain("hover:");
  });

  it.each(variants)("%s: active gives press feedback", (variant) => {
    expect(buttonStyles({ variant })).toContain("press");
  });

  it("never applies shadows other than the key highlight", () => {
    for (const variant of variants) {
      expect(buttonStyles({ variant })).not.toMatch(/shadow-(float|sheet|sm|md|lg|xl)/);
    }
  });

  it("lets a caller class win over a base class", () => {
    expect(buttonStyles({ className: "w-full" })).toContain("w-full");
  });
});
