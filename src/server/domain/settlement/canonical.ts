// Canonical JSON for the inputs hash (PRD Appendix E, rule 11): keys sorted at every level, no
// whitespace, arrays in order. A key whose value is undefined is left out, as JSON.stringify
// does, so an absent optional field and an explicit undefined are the same input.
export function canonical(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(canonical).join(",")}]`;
  if (value && typeof value === "object") {
    const record = value as Record<string, unknown>;
    return `{${Object.keys(record)
      .filter((key) => record[key] !== undefined)
      .sort()
      .map((key) => `${JSON.stringify(key)}:${canonical(record[key])}`)
      .join(",")}}`;
  }
  return JSON.stringify(value);
}
