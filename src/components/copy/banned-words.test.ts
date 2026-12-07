import { describe, expect, it } from "vitest";
import { BANNED_WORDS, findBannedWords } from "./banned-words.test-utils";

describe("findBannedWords: whole words only", () => {
  it("does not reject 'refunded' (it contains 'funded' but is a different word)", () => {
    expect(findBannedWords("Your pass was refunded.")).toEqual([]);
    expect(findBannedWords("Refunded passes pause the offer.")).toEqual([]);
    expect(findBannedWords("This pass is refunded/revoked.")).toEqual([]);
  });

  it("still rejects 'funded' as a word, in any case and next to punctuation", () => {
    expect(findBannedWords("Your offer is funded.")).toEqual(["funded"]);
    expect(findBannedWords("FUNDED")).toEqual(["funded"]);
    expect(findBannedWords("A (funded) offer, funded, or 'funded'")).toEqual(["funded"]);
  });

  it("does not reject a banned word inside a longer word", () => {
    for (const text of ["bestow", "the bestseller", "unfunded", "uninsured", "110x faster"]) {
      expect(findBannedWords(text), text).toEqual([]);
    }
  });

  it("treats '#1' as a rank, not the start of '#12'", () => {
    expect(findBannedWords("You're Founding Partner #12 of 20")).toEqual([]);
    expect(findBannedWords("We are #1")).toEqual(["#1"]);
    expect(findBannedWords("#1.")).toEqual(["#1"]);
  });

  it("still rejects the inflected hype words the old substring check caught", () => {
    for (const text of ["Unlocks growth", "unlocked", "Unlocking more", "leveraged reach", "supercharged results", "supercharging"]) {
      expect(findBannedWords(text).length, text).toBeGreaterThan(0);
    }
  });

  it("still rejects multi-word and hyphenated entries", () => {
    expect(findBannedWords("Paid instantly, every time")).toEqual(["paid instantly"]);
    expect(findBannedWords("A tamper-proof receipt")).toEqual(["tamper-proof"]);
    expect(findBannedWords("A game-changer")).toEqual(["game-changer"]);
    expect(findBannedWords("Get 10x the reach")).toEqual(["10x"]);
  });

  it("catches every entry in the list when it stands alone (no entry is dead)", () => {
    for (const entry of BANNED_WORDS) expect(findBannedWords(entry), entry).toContain(entry);
  });
});
