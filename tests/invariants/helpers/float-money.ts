import ts from "typescript";

export type FloatRule =
  | "float-parse-or-format"
  | "fractional-literal"
  | "dollar-cent-conversion"
  | "unrounded-division"
  | "fractional-rounding"
  | "invalid-escape-marker";

export interface FloatViolation {
  line: number;
  rule: FloatRule;
  snippet: string;
}

/**
 * Identifier words that mark a value as money. Whole words only, after splitting camelCase and snake_case, so
 * `baseCents` and `amount_cents` match but `deliverablesTotal` and `payload` do not.
 */
const MONEY_WORDS = new Set([
  "cents",
  "cent",
  "amount",
  "amounts",
  "price",
  "prices",
  "fee",
  "fees",
  "bonus",
  "bonuses",
  "revenue",
  "usd",
  "dollar",
  "dollars",
  "money",
  "cost",
  "costs",
  "budget",
  "owed",
  "spend",
  "balance",
  "payment",
  "payments",
  "payable",
  "earnings",
]);

const ARITHMETIC_OPERATORS = new Set<ts.SyntaxKind>([
  ts.SyntaxKind.PlusToken,
  ts.SyntaxKind.MinusToken,
  ts.SyntaxKind.AsteriskToken,
  ts.SyntaxKind.SlashToken,
  ts.SyntaxKind.PercentToken,
  ts.SyntaxKind.PlusEqualsToken,
  ts.SyntaxKind.MinusEqualsToken,
  ts.SyntaxKind.AsteriskEqualsToken,
  ts.SyntaxKind.SlashEqualsToken,
  ts.SyntaxKind.PercentEqualsToken,
]);
const SCALING_OPERATORS = new Set<ts.SyntaxKind>([ts.SyntaxKind.AsteriskToken, ts.SyntaxKind.AsteriskEqualsToken]);
const DIVISION_OPERATORS = new Set<ts.SyntaxKind>([ts.SyntaxKind.SlashToken, ts.SyntaxKind.SlashEqualsToken]);

/** Integer rounding down is the only rounding the PRD allows (section 10.7.1 rule 2, section 10.7 edge cases). */
const ROUND_DOWN_CALLS = new Set(["Math.floor", "Math.trunc"]);
const FRACTIONAL_ROUNDING_CALLS = new Set(["Math.round", "Math.ceil", "Math.fround"]);
const FLOAT_FORMAT_METHODS = new Set(["toFixed", "toPrecision", "toExponential"]);

const ESCAPE_MARKER = /float-ok(:\s*\S.{2,})?/;

function isMoneyName(name: string): boolean {
  return name
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .split(/[^A-Za-z0-9]+/)
    .some((word) => MONEY_WORDS.has(word.toLowerCase()));
}

function containsMoney(node: ts.Node): boolean {
  if (ts.isIdentifier(node) && isMoneyName(node.text)) return true;
  return ts.forEachChild(node, (child) => (containsMoney(child) ? true : undefined)) ?? false;
}

function containsMultiplicationOrDivision(node: ts.Node): boolean {
  if (
    ts.isBinaryExpression(node) &&
    (SCALING_OPERATORS.has(node.operatorToken.kind) || DIVISION_OPERATORS.has(node.operatorToken.kind))
  ) {
    return true;
  }
  return ts.forEachChild(node, (child) => (containsMultiplicationOrDivision(child) ? true : undefined)) ?? false;
}

function unwrap(node: ts.Node): ts.Node {
  let current = node;
  for (;;) {
    if (ts.isParenthesizedExpression(current) || ts.isAsExpression(current) || ts.isNonNullExpression(current)) {
      current = current.expression;
    } else if (
      ts.isPrefixUnaryExpression(current) &&
      (current.operator === ts.SyntaxKind.MinusToken || current.operator === ts.SyntaxKind.PlusToken)
    ) {
      current = current.operand;
    } else {
      return current;
    }
  }
}

function numericValue(node: ts.Node): number | undefined {
  const inner = unwrap(node);
  return ts.isNumericLiteral(inner) ? Number(inner.text.replace(/_/g, "")) : undefined;
}

function isFractional(value: number | undefined): boolean {
  return value !== undefined && !Number.isInteger(value);
}

function declaredName(name: ts.Node): string | undefined {
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isPrivateIdentifier(name)) return name.text;
  return undefined;
}

function isWrappedInRoundDown(node: ts.Node, source: ts.SourceFile): boolean {
  let current: ts.Node = node;
  while (current.parent && ts.isParenthesizedExpression(current.parent)) current = current.parent;
  const parent = current.parent;
  if (!parent || !ts.isCallExpression(parent)) return false;
  if (!parent.arguments.some((argument) => argument === current)) return false;
  return ROUND_DOWN_CALLS.has(parent.expression.getText(source));
}

/**
 * Finds float arithmetic on money in one file. Integer-cent code passes; see the rule list in the test file.
 * A violation can be suppressed on its own line or the line above with `// float-ok: <reason>`.
 */
export function findFloatMoney(path: string, text: string): FloatViolation[] {
  const kind = path.endsWith(".tsx") || path.endsWith(".jsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS;
  const source = ts.createSourceFile(path, text, ts.ScriptTarget.Latest, true, kind);
  const lines = text.split(/\r?\n/);
  const found = new Map<string, FloatViolation>();

  const report = (node: ts.Node, rule: FloatRule): void => {
    const line = source.getLineAndCharacterOfPosition(node.getStart(source)).line + 1;
    const suppressed = [lines[line - 1], lines[line - 2]].some((candidate) => {
      const marker = candidate === undefined ? null : ESCAPE_MARKER.exec(candidate);
      return marker !== null && marker[1] !== undefined;
    });
    if (suppressed) return;
    found.set(`${line}:${rule}`, { line, rule, snippet: (lines[line - 1] ?? "").trim().slice(0, 120) });
  };

  const visit = (node: ts.Node): void => {
    if (ts.isBinaryExpression(node)) {
      const operator = node.operatorToken.kind;
      const left = numericValue(node.left);
      const right = numericValue(node.right);
      if (ARITHMETIC_OPERATORS.has(operator) && (containsMoney(node.left) || containsMoney(node.right))) {
        if (isFractional(left) || isFractional(right)) report(node, "fractional-literal");
        const scalesByHundred = left === 100 || right === 100;
        if ((SCALING_OPERATORS.has(operator) || DIVISION_OPERATORS.has(operator)) && scalesByHundred) {
          report(node, "dollar-cent-conversion");
        }
        if (DIVISION_OPERATORS.has(operator) && !isWrappedInRoundDown(node, source)) {
          report(node, "unrounded-division");
        }
      }
      if (operator === ts.SyntaxKind.EqualsToken && containsMoney(node.left) && isFractional(right)) {
        report(node, "fractional-literal");
      }
    }

    if (
      (ts.isVariableDeclaration(node) ||
        ts.isPropertyAssignment(node) ||
        ts.isPropertyDeclaration(node) ||
        ts.isParameter(node)) &&
      node.initializer
    ) {
      const name = declaredName(node.name);
      if (name !== undefined && isMoneyName(name) && isFractional(numericValue(node.initializer))) {
        report(node, "fractional-literal");
      }
    }

    if (ts.isCallExpression(node)) {
      const callee = node.expression.getText(source);
      const isParse = callee === "parseFloat" || callee === "Number.parseFloat";
      const isFormat = ts.isPropertyAccessExpression(node.expression) && FLOAT_FORMAT_METHODS.has(node.expression.name.text);
      if (isParse || isFormat) report(node, "float-parse-or-format");
      if (
        FRACTIONAL_ROUNDING_CALLS.has(callee) &&
        node.arguments.some((argument) => containsMoney(argument) && containsMultiplicationOrDivision(argument))
      ) {
        report(node, "fractional-rounding");
      }
    }

    ts.forEachChild(node, visit);
  };
  visit(source);

  lines.forEach((candidate, index) => {
    const marker = ESCAPE_MARKER.exec(candidate);
    if (marker && marker[1] === undefined) {
      found.set(`${index + 1}:invalid-escape-marker`, {
        line: index + 1,
        rule: "invalid-escape-marker",
        snippet: candidate.trim().slice(0, 120),
      });
    }
  });

  return [...found.values()].sort((a, b) => a.line - b.line);
}
