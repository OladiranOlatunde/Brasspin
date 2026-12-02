import { describe, expect, it } from "vitest";
import { STATUS_TONES, type StatusTone } from "./status-tones";

const tones = Object.keys(STATUS_TONES) as StatusTone[];

describe("STATUS_TONES", () => {
  it("covers exactly verified, provisional and disputed", () => {
    expect(tones.sort()).toEqual(["disputed", "provisional", "verified"]);
  });

  it("gives every tone a text label", () => {
    for (const tone of tones) expect(STATUS_TONES[tone].label.length).toBeGreaterThan(0);
  });

  it("gives every tone a distinct icon so colour is never the only cue", () => {
    const icons = new Set(tones.map((tone) => STATUS_TONES[tone].icon));
    expect(icons.size).toBe(tones.length);
  });

  it("pairs each tint only with its own ink", () => {
    for (const tone of tones) {
      expect(STATUS_TONES[tone].chipClass).toBe(`bg-${tone}-tint text-${tone}-ink`);
    }
  });
});
