import { dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { FlatCompat } from "@eslint/eslintrc";

const compat = new FlatCompat({
  baseDirectory: dirname(fileURLToPath(import.meta.url)),
});

// FES-001 section 9.5 mechanical enforcement.
const MONEY_NAME = "/(cents|amount|price|pay)/i";
const ARBITRARY_TAILWIND = "\\b(?!data-|aria-)[a-z-]+-\\[";

const arbitraryTailwindRestrictions = [
  {
    selector: `Literal[value=${"/" + ARBITRARY_TAILWIND + "/"}]`,
    message: "No arbitrary Tailwind values (FES-001 DR-13). Use a token. data-[...] and aria-[...] variants are allowed.",
  },
  {
    selector: `TemplateElement[value.raw=${"/" + ARBITRARY_TAILWIND + "/"}]`,
    message: "No arbitrary Tailwind values (FES-001 DR-13). Use a token. data-[...] and aria-[...] variants are allowed.",
  },
];

const floatMoneyRestrictions = [
  {
    selector: "CallExpression[callee.name='parseFloat'], CallExpression[callee.property.name='parseFloat']",
    message: "No float money (FES-001 9.5). Money is integer cents; use lib/money.ts.",
  },
  {
    selector: "CallExpression[callee.property.name='toFixed']",
    message: "No float money (FES-001 9.5). Format cents with lib/money.ts.",
  },
  {
    selector: `BinaryExpression:matches([operator='+'], [operator='-'], [operator='*'], [operator='/'], [operator='%']):matches([left.name=${MONEY_NAME}], [right.name=${MONEY_NAME}], [left.property.name=${MONEY_NAME}], [right.property.name=${MONEY_NAME}])`,
    message: "No arithmetic on money identifiers outside lib/money.ts and the settlement module (FES-001 9.5).",
  },
];

const config = [
  { ignores: [".next/**", "node_modules/**", "coverage/**", "next-env.d.ts"] },
  ...compat.extends("next/core-web-vitals", "next/typescript"),
  {
    files: ["src/**/*.{ts,tsx}"],
    rules: {
      "react/forbid-dom-props": ["error", { forbid: ["style"] }],
      "react/forbid-component-props": ["error", { forbid: ["style"] }],
      "no-restricted-syntax": ["error", ...arbitraryTailwindRestrictions, ...floatMoneyRestrictions],
    },
  },
  {
    // The settlement engine does integer arithmetic on cents by design (PRD Appendix E, OQ-20).
    // It stays subject to the other rules, including the ban on parseFloat and toFixed.
    files: ["src/lib/money.ts", "src/**/settlement/**/*.{ts,tsx}"],
    rules: {
      "no-restricted-syntax": [
        "error",
        ...arbitraryTailwindRestrictions,
        ...floatMoneyRestrictions.filter((rule) => !rule.selector.startsWith("BinaryExpression")),
      ],
    },
  },
];

export default config;
