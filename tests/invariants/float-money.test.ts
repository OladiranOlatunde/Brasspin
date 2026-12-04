import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { findFloatMoney, type FloatRule } from "./helpers/float-money";
import { REPO_ROOT, readSourceFiles } from "./helpers/source-files";

/**
 * Invariant: money is integer cents, and no float arithmetic on money exists outside lib/money.ts.
 * Sources: AGENTS.md section 5 (Compensation), section 7 (Database and data), section 17 (enforced controls);
 * PRD section 1.4 rule 2, section 10.7.1 rule 1 and rule 2, K5.
 *
 * What counts as float arithmetic on money (an identifier counts as money when one of its words is cents, amount,
 * price, fee, bonus, revenue, usd, dollars, money, cost, budget, owed, spend, balance, payment, payable or earnings):
 *   float-parse-or-format   parseFloat, Number.parseFloat, .toFixed, .toPrecision or .toExponential anywhere
 *   fractional-literal      money combined with a fractional literal (x * 0.15), or a money name set to one (priceCents: 19.99)
 *   dollar-cent-conversion  money multiplied or divided by 100
 *   unrounded-division      money divided by anything unless the quotient goes straight into Math.floor or Math.trunc
 *   fractional-rounding     Math.round, Math.ceil or Math.fround over a money product or quotient
 *
 * Math.floor over a division is allowed because PRD section 10.7.1 rule 2 defines proration as
 * floor(baseCents x approved / deliverablesTotal). See docs/architecture/open-questions.md OQ-20: the FES lint rule would
 * flag that engine code, and AGENTS.md targets floats only.
 *
 * Exempt files: src/lib/money.ts, or the src/lib/money/ directory (OQ-30 records both spellings).
 * A false positive can be suppressed on its own line or the line above with `// float-ok: <reason>`. A marker without a
 * reason is itself a failure.
 */

const SCANNED_ROOTS = ["src"];
const SCANNED_EXTENSIONS = [".ts", ".tsx", ".mts", ".js", ".jsx", ".mjs"];

function isMoneyModule(path: string): boolean {
  return path === "src/lib/money.ts" || path.startsWith("src/lib/money/");
}

function rulesFor(code: string, path = "fixture.ts"): FloatRule[] {
  return findFloatMoney(path, code).map((violation) => violation.rule);
}

describe("invariant: no float arithmetic on money outside lib/money.ts", () => {
  // The scan reads and parses every file under src/. It takes 3 to 6 s depending on machine load, so the default 5 s
  // timeout failed intermittently when the whole suite ran in parallel. The assertion is unchanged.
  it("finds none in any source file", { timeout: 60_000 }, () => {
    const violations = readSourceFiles(SCANNED_ROOTS, SCANNED_EXTENSIONS)
      .filter((file) => !isMoneyModule(file.path))
      .flatMap((file) =>
        findFloatMoney(file.path, file.text).map(
          (violation) => `${file.path}:${violation.line} [${violation.rule}] ${violation.snippet}`,
        ),
      );
    expect(violations, `Float arithmetic on money:\n${violations.join("\n")}`).toEqual([]);
  });
});

describe("float-money detector: seeded violations are caught", () => {
  const seeded: Array<[string, string, FloatRule]> = [
    ["parseFloat on an amount", "const dollars = parseFloat(input.amount);", "float-parse-or-format"],
    ["Number.parseFloat", "const n = Number.parseFloat(row.value);", "float-parse-or-format"],
    ["toFixed on any value", "const label = value.toFixed(2);", "float-parse-or-format"],
    ["toPrecision on any value", "const label = value.toPrecision(4);", "float-parse-or-format"],
    ["fractional percentage of a price", "const fee = priceCents * 0.15;", "fractional-literal"],
    ["fractional literal added to money", "const total = baseCents + 0.5;", "fractional-literal"],
    ["fractional money variable", "const priceCents = 19.99;", "fractional-literal"],
    ["fractional money property", "const terms = { baseCents: 12.5 };", "fractional-literal"],
    ["fractional money assignment", "state.bonusCents = 7.25;", "fractional-literal"],
    ["dollars to cents", "const cents = dollars * 100;", "dollar-cent-conversion"],
    ["cents to dollars", "const dollars = amountCents / 100;", "dollar-cent-conversion"],
    ["even split without rounding down", "const share = totalPayCents / 3;", "unrounded-division"],
    ["compound division", "bonusCents /= 2;", "unrounded-division"],
    ["division rounded with Math.round", "const x = Math.round(amountCents / 3);", "unrounded-division"],
    ["rounding a money product", "const x = Math.round(amountCents * rate);", "fractional-rounding"],
    ["ceil over a money quotient", "const x = Math.ceil(feeCents / divisor);", "fractional-rounding"],
    ["escape marker without a reason", "const label = hours.toFixed(1); // float-ok", "invalid-escape-marker"],
    ["escape marker with a one-word non-reason", "const label = hours.toFixed(1); // float-ok: x", "invalid-escape-marker"],
  ];

  it.each(seeded)("%s", (_name, code, rule) => {
    expect(rulesFor(code)).toContain(rule);
  });

  it("reports a violation inside a .tsx file", () => {
    expect(rulesFor("export const Price = () => <b>{(priceCents / 100).toFixed(2)}</b>;", "fixture.tsx")).toEqual(
      expect.arrayContaining(["float-parse-or-format", "dollar-cent-conversion"]),
    );
  });

  it("reports the line of the violation", () => {
    const violations = findFloatMoney("fixture.ts", "const a = 1;\nconst b = 2;\nconst fee = priceCents * 0.15;\n");
    expect(violations.map((violation) => violation.line)).toEqual([3]);
  });

  it("does not let a marker without a reason suppress the violation it sits on", () => {
    expect(rulesFor("const fee = priceCents * 0.15; // float-ok")).toEqual(
      expect.arrayContaining(["fractional-literal", "invalid-escape-marker"]),
    );
  });
});

describe("float-money detector: integer-cent code is accepted", () => {
  const accepted: Array<[string, string]> = [
    ["integer addition", "const total = baseCents + bonusCents;"],
    ["integer multiplication by a count", "const bonus = Math.min(n, max) * perConversionCents;"],
    ["proration floored (PRD 10.7.1 rule 2)", "const base = Math.floor((terms.baseCents * k) / terms.deliverablesTotal);"],
    ["proration truncated", "const share = Math.trunc(totalCents / 3);"],
    ["integer cap", "const capped = Math.min(rawBonusCents, capCents);"],
    ["integer config constant", "export const LISTING_PRICE_CENTS = 3900;"],
    ["integer comparison", "const overCap = totalCents > totalCapCents;"],
    ["non-money division", "const hours = replyMs / 3_600_000;"],
    ["non-money fractional literal", "const delay = durationMs * 0.5;"],
    ["non-money rounding", "const pct = Math.round(clicks / views);"],
    ["non-money count named total", "const half = deliverablesTotal / 2;"],
    ["marker with a reason", "// float-ok: reply hours are not money\nconst label = hours.toFixed(1);"],
    ["marker with a reason on the same line", "const label = hours.toFixed(1); // float-ok: reply hours are not money"],
  ];

  it.each(accepted)("%s", (_name, code) => {
    expect(findFloatMoney("fixture.ts", code)).toEqual([]);
  });

  it("accepts the PRD Appendix E reference settlement engine unchanged", () => {
    const prdFile = readdirSync(join(REPO_ROOT, "docs")).find((name) => name.endsWith("_PRD.md"));
    expect(prdFile, "PRD not found in docs/").toBeDefined();
    const prd = readFileSync(join(REPO_ROOT, "docs", prdFile ?? ""), "utf8");
    const appendixE = prd.slice(prd.indexOf("# Appendix E. Reference implementation: settlement engine"));
    const block = /```ts\r?\n([\s\S]*?)```/.exec(appendixE);
    expect(block, "Appendix E code block not found in the PRD").not.toBeNull();
    const reference = block?.[1] ?? "";
    expect(reference).toContain("export function computeSettlement");
    expect(findFloatMoney("src/lib/domain/settlement/index.ts", reference)).toEqual([]);
  });
});
