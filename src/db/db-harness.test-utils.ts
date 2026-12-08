import { readFileSync } from "node:fs";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/node-postgres";
import { Client } from "pg";
import type { Database } from "@/db/client";
import * as schema from "@/db/schema";

// Real-Postgres test harness (B1). Used only by *.db.test.ts, which vitest runs only when
// DATABASE_URL is set (the CI "db" job). Each test file gets its own freshly created database, so
// files can run in parallel and leave nothing behind.
//
// This is test code. It uses drizzle-orm/node-postgres, the driver the application uses (ADR-041), on one
// connection per handle, so the SQL and the transactions under test are the ones that run in production.

const MIGRATIONS_DIR = join(process.cwd(), "drizzle");
const APP_ROLE_PASSWORD = "bp_app_test_only";
const SYSTEM_ROLE_PASSWORD = "bp_system_test_only";
// Serialises role creation and ALTER ROLE: roles are cluster-wide, databases are not. Advisory
// locks are scoped to ONE database, so this lock is taken on the shared admin database, never on
// a per-file test database (a lock taken there is invisible to every other test file).
const ROLE_LOCK = 5_150_001;

export function adminUrl(): string {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set; database tests need a real Postgres");
  return url;
}

function urlFor(database: string, user?: string, password?: string): string {
  const url = new URL(adminUrl());
  url.pathname = `/${database}`;
  if (user !== undefined) url.username = user;
  if (password !== undefined) url.password = password;
  return url.toString();
}

export type MigrationFile = { tag: string; statements: string[] };

// The migrations in journal order, each split on drizzle's statement breakpoint.
export function readMigrations(): MigrationFile[] {
  const journal = JSON.parse(readFileSync(join(MIGRATIONS_DIR, "meta", "_journal.json"), "utf8")) as {
    entries: { tag: string }[];
  };
  return journal.entries.map(({ tag }) => ({
    tag,
    statements: readFileSync(join(MIGRATIONS_DIR, `${tag}.sql`), "utf8")
      .split("--> statement-breakpoint")
      .map((statement) => statement.trim())
      .filter((statement) => statement.length > 0),
  }));
}

export type Connection = {
  client: Client;
  db: Database;
  close: () => Promise<void>;
};

// One connection, one drizzle handle: the same driver and the same transactions as the application.
export async function connect(url: string): Promise<Connection> {
  const client = new Client({ connectionString: url });
  await client.connect();
  const db = drizzle(client, { schema });
  return { client, db: db as unknown as Database, close: () => client.end() };
}

export type TestDatabase = {
  name: string;
  // The owner of every object, the role migrations run as.
  owner: () => Promise<Connection>;
  // bp_app, the runtime role (ADR-016). Cannot UPDATE or DELETE the append-only tables.
  app: () => Promise<Connection>;
  // bp_system, the system login (ADR-042 section 3.2): a separate role, not a member of bp_app.
  system: () => Promise<Connection>;
  // Connection strings for code that builds its own pool (the application's getDatabase, the middleware).
  ownerUrl: string;
  appUrl: string;
  systemUrl: string;
  applyMigrations: (from: number, to: number) => Promise<void>;
  drop: () => Promise<void>;
};

let counter = 0;

// Creates an empty database. `migrate: true` applies every migration and gives bp_app a login.
export async function createTestDatabase(options: { migrate: boolean } = { migrate: true }): Promise<TestDatabase> {
  counter += 1;
  const name = `bp_test_${process.pid}_${Date.now()}_${counter}`;
  const admin = new Client({ connectionString: adminUrl() });
  await admin.connect();
  await admin.query(`create database ${name}`);
  await admin.end();

  const ownerUrl = urlFor(name);
  const migrations = readMigrations();

  const applyMigrations = async (from: number, to: number): Promise<void> => {
    const owner = await connect(ownerUrl);
    const lock = new Client({ connectionString: adminUrl() });
    try {
      // Role creation in 0004 is cluster-wide: hold the lock on the shared admin database so
      // parallel test files cannot race ("tuple concurrently updated" on ALTER ROLE).
      await lock.connect();
      await lock.query("select pg_advisory_lock($1)", [ROLE_LOCK]);
      try {
        for (const migration of migrations.slice(from, to)) {
          for (const statement of migration.statements) await owner.client.query(statement);
        }
        // ALTER ROLE rewrites the role's row in pg_authid. It runs only the first time, while the role cannot log
        // in yet: the password never changes, and repeating it for every test database only widened the window for
        // "tuple concurrently updated" (seen in the Postgres log, always on this statement, in one test file per run).
        const role = await owner.client.query("select rolcanlogin from pg_roles where rolname = 'bp_app'");
        if (role.rowCount && !role.rows[0].rolcanlogin) {
          await owner.client.query(`alter role bp_app login password '${APP_ROLE_PASSWORD}'`);
        }
        const system = await owner.client.query("select rolcanlogin from pg_roles where rolname = 'bp_system'");
        if (system.rowCount && !system.rows[0].rolcanlogin) {
          await owner.client.query(`alter role bp_system login password '${SYSTEM_ROLE_PASSWORD}'`);
        }
      } finally {
        await lock.query("select pg_advisory_unlock($1)", [ROLE_LOCK]);
      }
    } finally {
      await lock.end();
      await owner.close();
    }
  };

  if (options.migrate) await applyMigrations(0, migrations.length);

  return {
    name,
    ownerUrl,
    appUrl: urlFor(name, "bp_app", APP_ROLE_PASSWORD),
    systemUrl: urlFor(name, "bp_system", SYSTEM_ROLE_PASSWORD),
    owner: () => connect(ownerUrl),
    app: () => connect(urlFor(name, "bp_app", APP_ROLE_PASSWORD)),
    system: () => connect(urlFor(name, "bp_system", SYSTEM_ROLE_PASSWORD)),
    applyMigrations,
    async drop() {
      const dropper = new Client({ connectionString: adminUrl() });
      await dropper.connect();
      try {
        await dropper.query(`drop database if exists ${name} with (force)`);
      } finally {
        await dropper.end();
      }
    },
  };
}
