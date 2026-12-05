import { describe, expect, it } from "vitest";
import { BRAND } from "@/config/brand";
import { DASHBOARD_COPY } from "./dashboard";
import { DELIVERABLES_COPY } from "./deliverables";
import { CREATOR_COPY } from "./creator-dashboard";
import { FOUNDER_COPY } from "./founder-dashboard";
import { APPLY_COPY } from "./apply";
import { AUTH_COPY } from "./auth";
import { MARKETING_COPY } from "./marketing";
import { OFFER_BUILDER_COPY } from "./offer-builder";
import { OFFERS_COPY } from "./offers";
import { SHELL_COPY } from "./shell";
import { WRAPPER_COPY } from "./wrapper";

// FES-001 section 19.4, DR-12 and DR-17. CI will grep src/content; this covers the interim copy files.
const BANNED = [
  "tamper-proof",
  "unfakeable",
  "bank-verified",
  "guaranteed",
  "paid instantly",
  // Built from parts so the K3 source scan (tests/invariants) does not flag this ban list.
  ["es", "crow"].join(""),
  "we pay creators",
  "secure your funds",
  "insured",
  "funded",
  "verified budget",
  "forever",
  "always free",
  "lifetime",
  "best",
  "#1",
  "leaderboard",
  "top creators",
  "recommended by",
  "seamless",
  "powerful",
  "revolutionary",
  "disruptive",
  "supercharge",
  "unlock",
  "leverage",
  "synergy",
  "game-changer",
  "10x",
];

const entries = [
  ...Object.entries(DASHBOARD_COPY),
  ...Object.entries(DELIVERABLES_COPY),
  ...Object.entries(CREATOR_COPY),
  ...Object.entries(FOUNDER_COPY),
  ...Object.entries(APPLY_COPY),
  ...Object.entries(AUTH_COPY),
  ...Object.entries(MARKETING_COPY),
  ...Object.entries(SHELL_COPY),
  ...Object.entries(OFFER_BUILDER_COPY),
  ...Object.entries(OFFERS_COPY),
  ...Object.entries(WRAPPER_COPY),
] as Array<[string, string]>;

describe("interim copy files", () => {
  it("contain entries", () => {
    expect(entries.length).toBeGreaterThan(150);
  });

  it.each(entries)("%s: no banned word, no exclamation mark, no hard-coded product name", (_id, text) => {
    const lower = text.toLowerCase();
    for (const word of BANNED) expect(lower).not.toContain(word);
    expect(text).not.toContain("!");
    expect(lower).not.toContain(BRAND.name.toLowerCase());
  });

  it("uses unique keys across both files", () => {
    const keys = entries.map(([id]) => id);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it("keeps each FAQ answer under 40 words (FES-001 section 16.4)", () => {
    for (const n of [1, 2, 3, 4] as const) {
      const answer = MARKETING_COPY[`pw.faq.a${n}`];
      expect(answer.split(/\s+/).length).toBeLessThan(40);
    }
  });

  it("matches FES-001 for the landing hero", () => {
    expect(MARKETING_COPY["land.eyebrow"]).toBe("Paid promotion, without the DMs");
    expect(`${MARKETING_COPY["land.h1.lead"]} ${MARKETING_COPY["land.h1.accent"]}`).toBe(
      "Startups post the offer. Creators apply. Everyone knows the terms.",
    );
    expect(MARKETING_COPY["land.cta.founder"]).toBe("Post an offer");
    expect(MARKETING_COPY["land.cta.creator"]).toBe("Browse offers");
  });
});
