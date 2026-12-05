// Canonical JSON (PRD Appendix E, rule 11): keys sorted at every level, no whitespace, arrays in
// order. A key whose value is undefined is left out, as JSON.stringify does. Pure. Used to hash
// frozen terms, and with the same behaviour as the settlement engine's inputs hash.
export function canonicalJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonicalJson).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonicalJson(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}
