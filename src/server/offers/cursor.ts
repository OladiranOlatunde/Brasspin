// Opaque pagination cursor: where the previous page ended, as (created_at, id). Keyset
// pagination, so a page never skips or repeats a row when new offers arrive (PRD 10.6.1).

export type Cursor = { createdAt: Date; id: string };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function encodeCursor(cursor: Cursor): string {
  const json = JSON.stringify({ c: cursor.createdAt.toISOString(), i: cursor.id });
  return Buffer.from(json, "utf8").toString("base64url");
}

// Returns null for anything that is not a cursor this module produced.
export function decodeCursor(value: string): Cursor | null {
  try {
    const parsed: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    if (typeof parsed !== "object" || parsed === null) return null;
    const { c, i } = parsed as { c?: unknown; i?: unknown };
    if (typeof c !== "string" || typeof i !== "string" || !UUID.test(i)) return null;
    const createdAt = new Date(c);
    if (Number.isNaN(createdAt.getTime()) || createdAt.toISOString() !== c) return null;
    return { createdAt, id: i };
  } catch {
    return null;
  }
}
