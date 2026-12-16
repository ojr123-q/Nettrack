/**
 * Phase 3 database checks: suppliers can't touch billing fields or see demo
 * requests, and Stripe's event log is server-only.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Pool } from "pg";
import { createTestDatabase, queryAs, type Actor } from "./helpers";

const ids = {
  admin: "00000000-0000-0000-0000-00000000000a",
  dave: "00000000-0000-0000-0000-0000000000d1",
  c1: "10000000-0000-0000-0000-000000000001",
};
const ADMIN: Actor = { role: "authenticated", userId: ids.admin };
const DAVE: Actor = { role: "authenticated", userId: ids.dave };
const ANON: Actor = { role: "anon", userId: null };

let pool: Pool;

beforeAll(async () => {
  pool = await createTestDatabase();
  await pool.query(`insert into auth.users (id, email) values ($1,'admin@test'),($2,'dave@test')`, [ids.admin, ids.dave]);
  await pool.query(`insert into public.admin_users (user_id) values ($1)`, [ids.admin]);
  await pool.query(
    `insert into public.clients (id, slug, business_name, business_type, sign_off_name, contact_email, subscription_status, stripe_customer_id)
     values ($1,'daves-discos','Dave''s Discos','dj','Dave','dave@test','active','cus_123')`,
    [ids.c1],
  );
  await pool.query(`insert into public.client_users (client_id, user_id) values ($1,$2)`, [ids.c1, ids.dave]);
  await pool.query(`insert into public.demo_requests (name, business_name, email) values ('Sam','Sam''s Snaps','sam@test')`);
  await pool.query(`insert into public.stripe_events (id, type) values ('evt_1','customer.subscription.updated')`);
}, 60_000);

afterAll(async () => {
  await pool?.end();
});

describe("billing fields", () => {
  it.each([
    ["subscription_status", "'trialing'"],
    ["stripe_customer_id", "'cus_hacked'"],
    ["stripe_subscription_id", "'sub_hacked'"],
    ["plan", "'pro'"],
    ["current_period_end", "now() + interval '10 years'"],
    ["cancel_at_period_end", "true"],
    ["paused_reason", "null"],
  ])("a supplier can't change their own %s", async (col, value) => {
    // paused_reason starts null, so set it first to make the "change" real
    if (col === "paused_reason") await pool.query(`update public.clients set paused_reason = 'billing' where id = $1`, [ids.c1]);
    await expect(
      queryAs(pool, DAVE, `update public.clients set ${col} = ${value} where id = $1`, [ids.c1]),
    ).rejects.toThrow(/Only an admin/);
    if (col === "paused_reason") await pool.query(`update public.clients set paused_reason = null where id = $1`, [ids.c1]);
  });

  it("a supplier CAN still edit their normal details", async () => {
    const res = await queryAs(pool, DAVE, `update public.clients set phone = '07700 900000' where id = $1`, [ids.c1]);
    expect(res.rowCount).toBe(1);
  });

  it("the admin can change billing fields", async () => {
    const res = await queryAs(pool, ADMIN, `update public.clients set plan = 'pro', subscription_status = 'canceled' where id = $1`, [ids.c1]);
    expect(res.rowCount).toBe(1);
  });

  it("only allows the plans that exist", async () => {
    await expect(pool.query(`update public.clients set plan = 'platinum' where id = $1`, [ids.c1])).rejects.toThrow(/check constraint/);
  });

  it("a Stripe customer can only belong to one client", async () => {
    await expect(
      pool.query(
        `insert into public.clients (slug, business_name, business_type, sign_off_name, contact_email, stripe_customer_id)
         values ('copycat','Copycat','dj','C','c@test','cus_123')`,
      ),
    ).rejects.toThrow(/duplicate key/);
  });
});

describe("demo requests and Stripe events", () => {
  it("suppliers can't see demo requests", async () => {
    const { rows } = await queryAs(pool, DAVE, `select * from public.demo_requests`);
    expect(rows).toHaveLength(0);
  });
  it("visitors can't see or add demo requests directly (only through the server)", async () => {
    expect((await queryAs(pool, ANON, `select * from public.demo_requests`)).rows).toHaveLength(0);
    await expect(
      queryAs(pool, ANON, `insert into public.demo_requests (name, business_name, email) values ('x','y','z@test')`),
    ).rejects.toThrow(/row-level security|permission denied/);
  });
  it("the admin sees demo requests and can tick them off", async () => {
    expect((await queryAs(pool, ADMIN, `select * from public.demo_requests`)).rows).toHaveLength(1);
    expect((await queryAs(pool, ADMIN, `update public.demo_requests set handled = true`)).rowCount).toBe(1);
  });
  it("nobody but the server can read Stripe's event log, not even the admin", async () => {
    expect((await queryAs(pool, ADMIN, `select * from public.stripe_events`)).rows).toHaveLength(0);
    expect((await queryAs(pool, DAVE, `select * from public.stripe_events`)).rows).toHaveLength(0);
  });
  it("the same Stripe event can't be recorded twice", async () => {
    await expect(pool.query(`insert into public.stripe_events (id, type) values ('evt_1','x')`)).rejects.toThrow(/duplicate key/);
  });
});

describe("heartbeats (health check)", () => {
  it("only the admin can read them; suppliers and the public see nothing and can't write", async () => {
    await pool.query(`insert into public.heartbeats (name, ran_at) values ('scheduler', now())`);
    expect((await queryAs(pool, ADMIN, `select * from public.heartbeats`)).rowCount).toBe(1);
    expect((await queryAs(pool, DAVE, `select * from public.heartbeats`)).rowCount).toBe(0);
    expect((await queryAs(pool, ANON, `select * from public.heartbeats`)).rowCount).toBe(0);
    await expect(queryAs(pool, DAVE, `insert into public.heartbeats (name, ran_at) values ('x', now())`)).rejects.toThrow();
  });
});
