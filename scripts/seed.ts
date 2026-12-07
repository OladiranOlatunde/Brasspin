import { neon } from "@neondatabase/serverless";

async function seed() {
  if (process.env.NODE_ENV !== "development") throw new Error("Development mode required");
  const url = process.env.DATABASE_URL;
  if (!url || process.env.SEED_CONFIRM_DATABASE_URL !== url) throw new Error("Explicit development database confirmation required");
  const sql = neon(url);
  await sql.transaction([
    sql`insert into users (id,email,name,is_founder) values ('b0000000-0000-4000-8000-000000000001','demo-founder@example.invalid','Demo founder',true) on conflict (id) do nothing`,
    sql`insert into users (id,email,name,is_creator) values ('b0000000-0000-4000-8000-000000000002','demo-creator@example.invalid','Demo creator',true) on conflict (id) do nothing`,
    sql`insert into startups (id,owner_user_id,slug,name,website_url) values ('b0000000-0000-4000-8000-000000000003','b0000000-0000-4000-8000-000000000001','demo-startup','Demo startup','https://example.com') on conflict (id) do nothing`,
    sql`insert into creators (id,user_id,handle,display_name) values ('b0000000-0000-4000-8000-000000000004','b0000000-0000-4000-8000-000000000002','demo-creator','Demo creator') on conflict (id) do nothing`,
    sql`insert into offers (id,startup_id,slug,title,product_url,objective,deliverable_type,audience_problem,must_show,no_go,platforms,usage_rights,terms,slots_total) values ('b0000000-0000-4000-8000-000000000005','b0000000-0000-4000-8000-000000000003','demo-offer','Demo offer','https://example.com','signups','sponsored_distribution','Demo audience','Demo product','No misleading claims',array['youtube'],'{}'::jsonb,'{"currency":"USD","baseCents":10000,"totalCapCents":10000,"deliverablesTotal":1}'::jsonb,1) on conflict (id) do nothing`
  ]);
}
seed().catch(() => { console.error("Development seed failed"); process.exitCode = 1; });
