import { Client } from "pg";

// Development seed (docs/ops/seed-validation.md). One real transaction on one pg connection: all rows or none.
// Idempotent: every insert is "on conflict (id) do nothing", so a second run changes nothing.
const FOUNDER = "b0000000-0000-4000-8000-000000000001";
const CREATOR_USER = "b0000000-0000-4000-8000-000000000002";
const STARTUP = "b0000000-0000-4000-8000-000000000003";
const CREATOR = "b0000000-0000-4000-8000-000000000004";
const OFFER = "b0000000-0000-4000-8000-000000000005";

const STATEMENTS: [string, unknown[]][] = [
  ["insert into users (id, email, name, is_founder) values ($1, 'demo-founder@example.invalid', 'Demo founder', true) on conflict (id) do nothing", [FOUNDER]],
  ["insert into users (id, email, name, is_creator) values ($1, 'demo-creator@example.invalid', 'Demo creator', true) on conflict (id) do nothing", [CREATOR_USER]],
  ["insert into startups (id, owner_user_id, slug, name, website_url) values ($1, $2, 'demo-startup', 'Demo startup', 'https://example.com') on conflict (id) do nothing", [STARTUP, FOUNDER]],
  ["insert into creators (id, user_id, handle, display_name) values ($1, $2, 'demo-creator', 'Demo creator') on conflict (id) do nothing", [CREATOR, CREATOR_USER]],
  [
    `insert into offers (id, startup_id, slug, title, product_url, objective, deliverable_type, audience_problem, must_show, no_go, platforms, usage_rights, terms, slots_total)
     values ($1, $2, 'demo-offer', 'Demo offer', 'https://example.com', 'signups', 'sponsored_distribution', 'Demo audience', 'Demo product', 'No misleading claims',
             array['youtube'], '{}'::jsonb, '{"currency":"USD","baseCents":10000,"totalCapCents":10000,"deliverablesTotal":1}'::jsonb, 1)
     on conflict (id) do nothing`,
    [OFFER, STARTUP],
  ],
];

async function seed(): Promise<void> {
  if (process.env.NODE_ENV !== "development") throw new Error("Development mode required");
  const url = process.env.DATABASE_URL;
  if (!url || process.env.SEED_CONFIRM_DATABASE_URL !== url) throw new Error("Explicit development database confirmation required");
  const client = new Client({ connectionString: url });
  await client.connect();
  try {
    await client.query("begin");
    for (const [text, values] of STATEMENTS) await client.query(text, values);
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    await client.end();
  }
}

// In development the real error is printed (this script refuses to run anywhere else). The URL is never printed.
seed().catch((error: unknown) => {
  console.error("Development seed failed:", error instanceof Error ? `${error.name}: ${error.message}` : error);
  process.exitCode = 1;
});
