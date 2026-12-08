import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { BRAND } from "@/config/brand";
import { findBannedWords } from "@/components/copy/banned-words.test-utils";
import { templates } from "@/server/emails/templates";

// QA: the banned-copy gate has to reach every piece of copy a person reads, including copy added later.
// src/components/copy/copy.test.ts lists its copy files by hand, so a new file is silently unchecked until someone
// remembers to add it. This file finds the files itself, so a new pricing, invite or receipt copy file is covered the
// day it is added, and it covers email templates and the launch copy documents, which that list does not reach.

const ROOT = process.cwd();
const COPY_DIR = join(ROOT, "src/components/copy");

type Glob = (pattern: string, options: { eager: true }) => Record<string, Record<string, unknown>>;
const modules = (import.meta as unknown as { glob: Glob }).glob("../../src/components/copy/*.ts", { eager: true });

const copyFiles = readdirSync(COPY_DIR).filter((f) => f.endsWith(".ts") && !f.includes(".test"));
const strings = Object.entries(modules)
  .filter(([path]) => !path.includes(".test"))
  .flatMap(([path, mod]) =>
    Object.values(mod).flatMap((value) =>
      value !== null && typeof value === "object"
        ? Object.entries(value as Record<string, unknown>).filter((e): e is [string, string] => typeof e[1] === "string").map(([key, text]) => ({ file: path.split("/").pop()!, key, text }))
        : [],
    ),
  );

describe("every copy file under src/components/copy is scanned, found by the test, not listed by hand", () => {
  it("finds the copy files and reads strings from each", () => {
    expect(copyFiles.length).toBeGreaterThan(15);
    const filesWithStrings = new Set(strings.map((s) => s.file));
    // A copy file that exports no string record would be skipped silently; name it here instead.
    const empty = copyFiles.filter((f) => !f.startsWith("fill-copy") && !f.startsWith("banned-words") && !filesWithStrings.has(f));
    expect(empty, "copy files with no string entries to scan").toEqual([]);
  });

  // Copy that breaks the rules today, pinned instead of excused: each entry runs as an expected failure with the reason,
  // and flips to a plain check (remove the entry) when the wording is changed. The gate itself is not loosened.
  const KNOWN: Record<string, string> = {
    "invites.ts invite.terms.views.best": 'contains the banned word "best" in "Views are counted on your best deliverable only." It states a rule, not a boast; Frontend and Content decide the wording.',
  };
  const check = (text: string) => {
    expect(findBannedWords(text)).toEqual([]);
    expect(text).not.toContain("!");
    expect(text.toLowerCase()).not.toContain(BRAND.name.toLowerCase());
  };
  const all: Array<[string, string]> = strings.map((s) => [`${s.file} ${s.key}`, s.text]);

  it.each(all.filter(([id]) => !(id in KNOWN)))("%s: no banned word, no exclamation mark, no hard-coded product name", (_id, text) => check(text));
  it.fails.each(all.filter(([id]) => id in KNOWN))("KNOWN DEFECT %s", (_id, text) => check(text));

  it("every known defect still exists in the copy (so a fixed one is removed from the list)", () => {
    const ids = new Set(all.map(([id]) => id));
    for (const id of Object.keys(KNOWN)) expect(ids.has(id), `${id} is no longer in the copy`).toBe(true);
  });
});

describe("email templates: subject, text and html carry no banned word or exclamation mark", () => {
  const input = { offer: "Demo", creator: "Demo creator", date: "Tomorrow", count: 3, amount: "$10.00", product: "Demo", what: "Link", details: "Some details.", url: "https://example.com/x", repeatUrl: "https://example.com/r", unsubscribeUrl: "https://example.com/u", contactReason: "You asked.", digestOffers: [{ offer: "Demo offer", summary: "A short description.", url: "https://example.com/offers/demo" }] };

  it.each(Object.entries(templates))("%s", (_id, template) => {
    const result = template(input);
    const visible = `${result.subject}\n${result.text}\n${result.html.replace(/<[^>]*>/g, " ")}`;
    expect(findBannedWords(visible)).toEqual([]);
    expect(visible).not.toContain("!");
  });
});

describe("launch copy documents", () => {
  const docs = [...readdirSync(join(ROOT, "docs/launch")).filter((f) => f.endsWith(".md")).map((f) => join("docs/launch", f)), "docs/design/pricing-and-invite.md"];

  it.each(docs)("%s never uses the money-holding words", (path) => {
    const text = readFileSync(join(ROOT, path), "utf8");
    expect(text.toLowerCase()).not.toMatch(/\b(?:es\x63row|wal\x6cet|pay\x6fut)s?\b/);
  });
});

// Legal drafts (docs/legal-drafts, Content, 7 Dec 2026): the same wording rules apply to what will be published.
// The legal entity name is a founder-mandated fact in these files, so the product-name rule is not applied here.
describe("legal drafts: no money-holding words, no exclamation marks, no banned hype words", () => {
  const legal = readdirSync(join(ROOT, "docs/legal-drafts")).filter((f) => f.endsWith(".md"));
  // Pinned instead of excused; remove the entry when the file is fixed (the check below fails if it is already clean).
  const KNOWN_LEGAL: Record<string, string> = {
    "pass-terms-draft.md": 'line 50 is a drafting note that quotes the banned words "lifetime" and "best value"; it must come out before the page is published',
  };

  it("finds the drafts", () => expect(legal.length).toBeGreaterThanOrEqual(7));

  it.each(legal)("%s: never uses the money-holding words and has no exclamation mark", (file) => {
    const text = readFileSync(join(ROOT, "docs/legal-drafts", file), "utf8");
    expect(text.toLowerCase()).not.toMatch(/\b(?:es\x63row|wal\x6cet|pay\x6fut)s?\b/);
    expect(text).not.toContain("!");
  });

  it.each(legal.filter((f) => !(f in KNOWN_LEGAL)))("%s: no banned hype word", (file) => {
    expect(findBannedWords(readFileSync(join(ROOT, "docs/legal-drafts", file), "utf8"))).toEqual([]);
  });

  it.fails.each(legal.filter((f) => f in KNOWN_LEGAL))("KNOWN DEFECT %s", (file) => {
    expect(findBannedWords(readFileSync(join(ROOT, "docs/legal-drafts", file), "utf8"))).toEqual([]);
  });

  it("every known legal defect still names a real file", () => {
    for (const file of Object.keys(KNOWN_LEGAL)) expect(legal, `${file} is gone`).toContain(file);
  });
});

