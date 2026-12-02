import { describe, expect, it } from "vitest";
import { describedBy, fieldIds, shouldShowCounter } from "./form-field-logic";

describe("shouldShowCounter", () => {
  it("is hidden until the last 20% of the limit", () => {
    expect(shouldShowCounter(0, 100)).toBe(false);
    expect(shouldShowCounter(79, 100)).toBe(false);
    expect(shouldShowCounter(80, 100)).toBe(true);
    expect(shouldShowCounter(100, 100)).toBe(true);
  });

  it("stays visible when over the limit so the user sees how far", () => {
    expect(shouldShowCounter(120, 100)).toBe(true);
  });

  it("rounds the threshold up for limits that do not divide evenly", () => {
    expect(shouldShowCounter(71, 90)).toBe(false);
    expect(shouldShowCounter(72, 90)).toBe(true);
  });

  it("never shows for a non-positive limit", () => {
    expect(shouldShowCounter(5, 0)).toBe(false);
    expect(shouldShowCounter(5, -1)).toBe(false);
  });
});

describe("describedBy", () => {
  it("points at the helper when there is no error", () => {
    expect(describedBy("pitch", true, false)).toBe(fieldIds("pitch").helper);
  });

  it("points at the error, and only the error, when both exist", () => {
    expect(describedBy("pitch", true, true)).toBe(fieldIds("pitch").error);
  });

  it("points at nothing when there is neither", () => {
    expect(describedBy("pitch", false, false)).toBeUndefined();
  });

  it("builds ids from the field id", () => {
    expect(fieldIds("a")).toEqual({ helper: "a-helper", error: "a-error" });
  });
});
