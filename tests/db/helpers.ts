/**
 * Test helpers for the database security (RLS) tests.
 *
 * They create a brand-new, throwaway database, load the Supabase "shim"
 * (so plain Postgres behaves like Supabase) and then every migration in
 * supabase/migrations, in order.
 *
 * Which Postgres server is used: TEST_DATABASE_URL, or by default the one
 * that `npx supabase start` runs on your laptop (port 54322).
 */
import fs from "node:fs";
import path from "node:path";
import { Client, Pool } from "pg";

export const SERVER_URL =
  process.env.TEST_DATABASE_URL ?? "postgresql://postgres:postgres@127.0.0.1:54322/postgres";
const TEST_DB = "nettrack_rls_test";

export async function createTestDatabase(): Promise<Pool> {
  // 1. Drop and recreate the throwaway database
  const admin = new Client({ connectionString: SERVER_URL });
  await admin.connect();
  await admin.query(`drop database if exists ${TEST_DB} with (force)`);
  await admin.query(`create database ${TEST_DB}`);
  await admin.end();

  // 2. Load the shim and the migrations into it
  const url = new URL(SERVER_URL);
  url.pathname = `/${TEST_DB}`;
  const pool = new Pool({ connectionString: url.toString() });
  const root = path.resolve(__dirname, "../..");
  await pool.query(fs.readFileSync(path.join(root, "tests/db/supabase-shim.sql"), "utf8"));
  const dir = path.join(root, "supabase/migrations");
  for (const file of fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    await pool.query(fs.readFileSync(path.join(dir, file), "utf8"));
  }
  return pool;
}

/** Who is making the request. `null` user = not logged in (anon). */
export type Actor = { role: "anon" | "authenticated"; userId: string | null };

/**
 * Run a query exactly as Supabase would for a given logged-in user:
 * switch to the `authenticated` role and set the JWT "sub" claim.
 * The transaction is always rolled back, so tests can't affect each other.
 */
export async function queryAs<T = Record<string, unknown>>(
  pool: Pool,
  actor: Actor,
  sql: string,
  params: unknown[] = [],
): Promise<{ rows: T[]; rowCount: number }> {
  const client = await pool.connect();
  try {
    await client.query("begin");
    await client.query(`set local role ${actor.role}`);
    await client.query("select set_config('request.jwt.claims', $1, true)", [
      JSON.stringify(actor.userId ? { sub: actor.userId, role: actor.role } : { role: "anon" }),
    ]);
    const res = await client.query(sql, params);
    return { rows: res.rows as T[], rowCount: res.rowCount ?? 0 };
  } finally {
    await client.query("rollback").catch(() => {});
    client.release();
  }
}
