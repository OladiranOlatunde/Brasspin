import { describe, expect, it } from "vitest";
import { inputStyles, textareaStyles } from "./field-styles";

describe.each([
  ["inputStyles", inputStyles],
  ["textareaStyles", textareaStyles],
])("%s", (_name, styles) => {
  it("uses a field-edge border by default", () => {
    expect(styles()).toContain("border-field-edge");
    expect(styles()).not.toContain("border-disputed");
  });

  it("switches to a disputed border when invalid", () => {
    const classes = styles({ invalid: true });
    expect(classes).toContain("border-disputed");
    expect(classes).not.toContain("border-field-edge");
  });

  it("has a disabled state with disabled text on a sunken fill", () => {
    const classes = styles();
    expect(classes).toContain("disabled:bg-sunken");
    expect(classes).toContain("disabled:text-ink-disabled");
    expect(classes).toContain("disabled:cursor-not-allowed");
  });

  it("uses 16px text on mobile so iOS does not zoom", () => {
    const classes = styles();
    expect(classes).toContain("text-base");
    expect(classes).toContain("md:text-body");
  });

  it("shows placeholders in ink-muted, which passes 4.5:1 on surface", () => {
    expect(styles()).toContain("placeholder:text-ink-muted");
  });
});

describe("inputStyles", () => {
  it("is at least 44px tall", () => {
    expect(inputStyles()).toContain("min-h-11");
  });
});
