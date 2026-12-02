import { integer, pgTable, primaryKey, text, uuid } from "drizzle-orm/pg-core";
import { tstz } from "@/db/columns";
import { users } from "@/db/schema/identity";

// Auth.js adapter tables. The PRD says the adapter creates them and does not specify
// them (PRD 10.4.2 comment, OQ-48), so the shape follows @auth/drizzle-adapter. Property
// names are the ones the adapter reads and writes; column names are snake_case like
// every other table. They are not counted among the 32 PRD tables.

export const accounts = pgTable(
  "accounts",
  {
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: text("type").notNull(),
    provider: text("provider").notNull(),
    providerAccountId: text("provider_account_id").notNull(),
    refresh_token: text("refresh_token"),
    access_token: text("access_token"),
    expires_at: integer("expires_at"),
    token_type: text("token_type"),
    scope: text("scope"),
    id_token: text("id_token"),
    session_state: text("session_state"),
  },
  (t) => [primaryKey({ name: "accounts_pkey", columns: [t.provider, t.providerAccountId] })],
);

// Database sessions (PRD 10.10). Sign-out deletes the row. The session token is stored as
// Auth.js issues it; the PRD hashes only magic-link tokens at rest.
export const sessions = pgTable("sessions", {
  sessionToken: text("session_token").primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .references(() => users.id, { onDelete: "cascade" }),
  expires: tstz("expires").notNull(),
});

// Magic-link tokens. Auth.js stores a hash of the token, not the token (PRD 10.10),
// and deletes the row when it is used, so a link works once.
export const verificationTokens = pgTable(
  "verification_tokens",
  {
    identifier: text("identifier").notNull(),
    token: text("token").notNull(),
    expires: tstz("expires").notNull(),
  },
  (t) => [primaryKey({ name: "verification_tokens_pkey", columns: [t.identifier, t.token] })],
);
