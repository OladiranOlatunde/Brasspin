import { describe, expect, it } from "vitest";
import { privateReceiptReplySchema, publicReceiptReplySchema } from "./contract";
import { findMockReceipt } from "./mock-receipts";
import { privateScreenFrom, publicScreenFrom, shareCardSvg, socialText } from "./receipt-model";

const issued = findMockReceipt("creator");
const publicScreen = findMockReceipt("public");
if (issued?.state !== "issued" || publicScreen?.state !== "public") throw new Error("sample states missing");
const privateBody = issued.data;
const publicBody = publicScreen.data;
const colors = { paper: "white", ink: "black", muted: "gray" };

describe("privateScreenFrom (GET /api/v1/deals/{dealId}/receipt)", () => {
  it("an issued receipt becomes the screen, and the contract accepts the sample", () => {
    expect(privateReceiptReplySchema.safeParse(privateBody).success).toBe(true);
    expect(privateScreenFrom(200, privateBody)).toMatchObject({ state: "issued" });
  });

  it("'none' carries the viewer's role and the reason, never a receipt", () => {
    expect(privateScreenFrom(200, { state: "none", viewer_role: "founder", reason: "unacknowledged" })).toEqual({ state: "none", role: "founder", reason: "unacknowledged" });
  });

  it("401 is signed out; 403 and 404 are one 'not yours' answer; anything else is an error", () => {
    expect(privateScreenFrom(401, null)).toEqual({ state: "permission", reason: "signed_out" });
    expect(privateScreenFrom(403, {})).toEqual({ state: "permission", reason: "not_yours" });
    expect(privateScreenFrom(404, {})).toEqual({ state: "permission", reason: "not_yours" });
    for (const status of [429, 500, 502]) expect(privateScreenFrom(status, null)).toEqual({ state: "error" });
  });

  it("a reply that does not fit the contract is an error, and invents nothing", () => {
    for (const body of [null, {}, { ...privateBody, receipt: { ...privateBody.receipt, amount_cents: "750" } }, { ...privateBody, receipt: { ...privateBody.receipt, short_hash: "xyz" } }, { state: "none", viewer_role: "founder", reason: "later" }]) {
      expect(privateScreenFrom(200, body)).toEqual({ state: "error" });
    }
  });
});

describe("publicScreenFrom (GET /api/v1/receipts/public/{id})", () => {
  it("a public receipt becomes the screen; the contract accepts the sample with and without an amount", () => {
    expect(publicScreenFrom(200, publicBody)).toMatchObject({ state: "public" });
    expect(publicReceiptReplySchema.safeParse({ ...publicBody, receipt: { ...publicBody.receipt, amount_cents: null } }).success).toBe(true);
  });

  it("an unknown id and a receipt that is not public are the same answer: any 404, whatever the body", () => {
    const unknown = publicScreenFrom(404, { error: { code: "not_found", message: "Not found." } });
    const unpublished = publicScreenFrom(404, { error: { code: "not_found", message: "Not found.", details: null } });
    expect(unknown).toEqual({ state: "not_found" });
    expect(unpublished).toEqual(unknown);
  });

  it("withdrawn is its own answer, with no details", () => {
    expect(publicScreenFrom(200, { state: "withdrawn" })).toEqual({ state: "withdrawn" });
  });

  it("feedback counts under three responses are refused by the contract; malformed is an error", () => {
    expect(publicScreenFrom(200, { ...publicBody, feedback_counts: { yes: 1, total: 2 } })).toEqual({ state: "error" });
    expect(publicScreenFrom(500, null)).toEqual({ state: "error" });
    expect(publicScreenFrom(200, { state: "public" })).toEqual({ state: "error" });
  });
});

describe("socialText: never a number the receipt does not hold", () => {
  const url = "https://example.com/r/x";
  it("creator post names the startup and the approved count", () => {
    expect(socialText("creator", privateBody.receipt, url)).toBe(`Got paid by Northwind Notes for 3 approved deliverables. Receipt: ${url}`);
  });
  it("founder post names the creator and the signups, only when both exist", () => {
    expect(socialText("founder", privateBody.receipt, url)).toBe(`Mei Tanaka brought 64 verified signups. Receipt: ${url}`);
    expect(socialText("founder", { ...privateBody.receipt, creator_name: null }, url)).toBe(`A completed deal with Northwind Notes. Receipt: ${url}`);
    expect(socialText("founder", { ...privateBody.receipt, results: [] }, url)).toBe(`A completed deal with Northwind Notes. Receipt: ${url}`);
  });
  it("the public page's post is the plain one", () => {
    expect(socialText("public", privateBody.receipt, url)).toBe(`A completed deal with Northwind Notes. Receipt: ${url}`);
  });
});

describe("shareCardSvg", () => {
  it("is built from the receipt, with the amount only when it is not hidden", () => {
    const shown = shareCardSvg(privateBody.receipt, colors, false);
    expect(shown).toContain("Northwind Notes");
    expect(shown).toContain("$750.00");
    expect(shown).toContain("64 verified signups · Server event");
    const hidden = shareCardSvg(privateBody.receipt, colors, true);
    expect(hidden).not.toContain("$");
    expect(hidden).toContain("Confirmed by Mei Tanaka");
  });

  it("a public receipt with no amount never shows one, even if amounts are not hidden", () => {
    expect(shareCardSvg({ ...publicBody.receipt, amount_cents: null }, colors, false)).not.toContain("$");
  });

  it("escapes anything a party wrote, so a name cannot break out of the file", () => {
    const svg = shareCardSvg({ ...privateBody.receipt, startup_name: `A<b>&"'` }, colors, true);
    expect(svg).not.toContain("<b>");
    expect(svg).toContain("A&lt;b&gt;&amp;&quot;&apos;");
  });

  it("uses only the colours it was given: no colour literal in the file", () => {
    const svg = shareCardSvg(privateBody.receipt, colors, false);
    expect(svg.match(/fill="([^"]+)"/g)?.every((fill) => ["fill=\"white\"", "fill=\"black\"", "fill=\"gray\""].includes(fill))).toBe(true);
  });
});
