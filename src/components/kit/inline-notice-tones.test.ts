import { describe, expect, it } from "vitest";
import { NOTICE_TONES, type NoticeTone } from "./inline-notice-tones";

const tones = Object.keys(NOTICE_TONES) as NoticeTone[];

describe("NOTICE_TONES", () => {
  it("covers info, warn, error and success", () => {
    expect([...tones].sort()).toEqual(["error", "info", "success", "warn"]);
  });

  it("gives every tone its own icon so colour is never the only cue", () => {
    expect(new Set(tones.map((tone) => NOTICE_TONES[tone].icon)).size).toBe(tones.length);
  });

  it("keeps info neutral: no brand or status colour, no blue", () => {
    const info = NOTICE_TONES.info.className;
    expect(info).toContain("text-ink");
    expect(info).not.toMatch(/brand|verified|provisional|disputed|blue/);
  });

  it.each(["warn", "error", "success"] as const)("%s pairs its tint only with its own ink", (tone) => {
    const family = { warn: "provisional", error: "disputed", success: "verified" }[tone];
    expect(NOTICE_TONES[tone].className).toBe(
      `border-${family} bg-${family}-tint text-${family}-ink`,
    );
  });

  it("announces errors assertively and everything else politely", () => {
    expect(NOTICE_TONES.error.role).toBe("alert");
    expect(NOTICE_TONES.info.role).toBe("status");
    expect(NOTICE_TONES.warn.role).toBe("status");
    expect(NOTICE_TONES.success.role).toBe("status");
  });
});
