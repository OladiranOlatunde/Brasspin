import { sql, type SQL } from "drizzle-orm";
import { customType, integer, timestamp, type AnyPgColumn } from "drizzle-orm/pg-core";

export const citext = customType<{ data: string }>({
  dataType() {
    return "citext";
  },
});

export const bytea = customType<{ data: Buffer }>({
  dataType() {
    return "bytea";
  },
});

export const tstz = (name: string) => timestamp(name, { withTimezone: true });

export const createdAt = () => tstz("created_at").notNull().defaultNow();

// Every money column is built here, so money is always integer cents (PRD 10.4.2,
// AGENTS.md section 7). Never use numeric, real or double precision for money.
export const cents = (name: string) => integer(name);

const literal = (value: string | number) =>
  typeof value === "number" ? sql.raw(String(value)) : sql.raw(`'${value.replaceAll("'", "''")}'`);

export function inList(column: AnyPgColumn, values: readonly (string | number)[]): SQL {
  return sql`${column} in (${sql.join(values.map(literal), sql.raw(", "))})`;
}
