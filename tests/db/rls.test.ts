/**
 * PROOF THAT SUPPLIERS CAN'T SEE EACH OTHER'S DATA.
 *
 * We create two suppliers (Dave's Discos and Lens & Lace), each with a login,
 * plus an admin and a logged-in stranger. Then we try every sneaky thing a
 * supplier could do with their own login and check the database blocks it.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Pool } from "pg";
import { createTestDatabase, queryAs, type Actor } from "./helpers";

const ids = {
  admin: "00000000-0000-0000-0000-00000000000a",
  dave: "00000000-0000-0000-0000-0000000000d1", // supplier 1 login
  lens: "00000000-0000-0000-0000-0000000000e2", // supplier 2 login
  stranger: "00000000-0000-0000-0000-0000000000ff",
  c1: "10000000-0000-0000-0000-000000000001",
  c2: "20000000-0000-0000-0000-000000000002",
  e1: "11000000-0000-0000-0000-000000000001",
  e2: "22000000-0000-0000-0000-000000000002",
};

const ADMIN: Actor = { role: "authenticated", userId: ids.admin };
const DAVE: Actor = { role: "authenticated", userId: ids.dave };
const LENS: Actor = { role: "authenticated", userId: ids.lens };
const STRANGER: Actor = { role: "authenticated", userId: ids.stranger };
const ANON: Actor = { role: "anon", userId: null };

let pool: Pool;

beforeAll(async () => {
  pool = await createTestDatabase();
  // Fixtures are inserted as the database owner (like the server would).
  await pool.query(
    `insert into auth.users (id, email) values
       ($1,'admin@test'),($2,'dave@test'),($3,'lens@test'),($4,'stranger@test')`,
    [ids.admin, ids.dave, ids.lens, ids.stranger],
  );
  await pool.query(`insert into public.admin_users (user_id) values ($1)`, [ids.admin]);
  await pool.query(
    `insert into public.clients (id, slug, business_name, business_type, sign_off_name, contact_email)
     values ($1,'daves-discos','Dave''s Discos','dj','Dave','dave@test'),
            ($2,'lens-and-lace','Lens & Lace','photographer','Priya','lens@test')`,
    [ids.c1, ids.c2],
  );
  await pool.query(`insert into public.client_users (client_id, user_id) values ($1,$2),($3,$4)`, [
    ids.c1, ids.dave, ids.c2, ids.lens,
  ]);
  await pool.query(
    `insert into public.enquiries (id, client_id, source, couple_name, email)
     values ($1,$2,'form','Amy & Ben','amy@test'), ($3,$4,'form','Cara & Dan','cara@test')`,
    [ids.e1, ids.c1, ids.e2, ids.c2],
  );
  await pool.query(
    `insert into public.messages (client_id, enquiry_id, direction, kind, status, body)
     values ($1,$2,'outbound','initial_reply','sent','Hi Amy'),
            ($3,$4,'outbound','initial_reply','sent','Hi Cara')`,
    [ids.c1, ids.e1, ids.c2, ids.e2],
  );
  await pool.query(
    `insert into public.suppressions (client_id, email) values ($1,'x@test'),($2,'y@test')`,
    [ids.c1, ids.c2],
  );
  await pool.query(
    `insert into public.audit_log (client_id, actor, action) values ($1,'system','a'),($2,'system','b')`,
    [ids.c1, ids.c2],
  );
  await pool.query(
    `insert into public.system_events (client_id, level, source, message)
     values ($1,'error','test','c1 error'),($2,'error','test','c2 error'),(null,'error','test','global')`,
    [ids.c1, ids.c2],
  );
}, 60_000);

afterAll(async () => {
  await pool?.end();
});

const TABLES = ["clients", "enquiries", "messages", "suppressions", "audit_log", "system_events"];

describe("reading data", () => {
  it.each(TABLES)("supplier 1 only ever sees their own rows in %s", async (table) => {
    const col = table === "clients" ? "id" : "client_id";
    const { rows } = await queryAs<{ cid: string }>(pool, DAVE, `select ${col} as cid from public.${table}`);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.cid === ids.c1)).toBe(true);
  });

  it.each(TABLES)("supplier 2 only ever sees their own rows in %s", async (table) => {
    const col = table === "clients" ? "id" : "client_id";
    const { rows } = await queryAs<{ cid: string }>(pool, LENS, `select ${col} as cid from public.${table}`);
    expect(rows.length).toBeGreaterThan(0);
    expect(rows.every((r) => r.cid === ids.c2)).toBe(true);
  });

  it("supplier 1 gets nothing back when asking for supplier 2's enquiry by id", async () => {
    const { rows } = await queryAs(pool, DAVE, `select * from public.enquiries where id = $1`, [ids.e2]);
    expect(rows).toHaveLength(0);
  });

  it.each([...TABLES, "client_users", "admin_users"])("a visitor who isn't logged in sees nothing in %s", async (table) => {
    const { rows } = await queryAs(pool, ANON, `select * from public.${table}`);
    expect(rows).toHaveLength(0);
  });

  it.each(TABLES)("a logged-in stranger with no supplier sees nothing in %s", async (table) => {
    const { rows } = await queryAs(pool, STRANGER, `select * from public.${table}`);
    expect(rows).toHaveLength(0);
  });

  it("the admin sees every supplier", async () => {
    const { rows } = await queryAs(pool, ADMIN, `select id from public.clients`);
    expect(rows).toHaveLength(2);
    const enq = await queryAs(pool, ADMIN, `select id from public.enquiries`);
    expect(enq.rows).toHaveLength(2);
  });

  it("supplier 1 cannot see supplier 2's login link", async () => {
    const { rows } = await queryAs<{ client_id: string }>(pool, DAVE, `select client_id from public.client_users`);
    expect(rows.map((r) => r.client_id)).toEqual([ids.c1]);
  });
});

describe("changing data", () => {
  it("supplier 1 cannot edit supplier 2's enquiry (0 rows changed)", async () => {
    const res = await queryAs(pool, DAVE, `update public.enquiries set status = 'lost' where id = $1`, [ids.e2]);
    expect(res.rowCount).toBe(0);
  });

  it("supplier 1 cannot edit supplier 2's business details", async () => {
    const res = await queryAs(pool, DAVE, `update public.clients set business_name = 'hacked' where id = $1`, [ids.c2]);
    expect(res.rowCount).toBe(0);
  });

  it("supplier 1 cannot approve supplier 2's messages", async () => {
    const res = await queryAs(pool, DAVE, `update public.messages set status = 'approved' where client_id = $1`, [ids.c2]);
    expect(res.rowCount).toBe(0);
  });

  it("supplier 1 cannot create an enquiry for supplier 2", async () => {
    await expect(
      queryAs(pool, DAVE, `insert into public.enquiries (client_id, source) values ($1,'manual')`, [ids.c2]),
    ).rejects.toThrow(/row-level security/);
  });

  it("supplier 1 cannot move their enquiry over to supplier 2", async () => {
    await expect(
      queryAs(pool, DAVE, `update public.enquiries set client_id = $1 where id = $2`, [ids.c2, ids.e1]),
    ).rejects.toThrow(/row-level security/);
  });

  it("supplier 1 cannot attach a message to supplier 2's enquiry", async () => {
    await expect(
      queryAs(
        pool, DAVE,
        `insert into public.messages (client_id, enquiry_id, direction, kind, status) values ($1,$2,'outbound','manual','sent')`,
        [ids.c1, ids.e2],
      ),
    ).rejects.toThrow(/foreign key/);
  });

  it("supplier 1 cannot give themselves access to supplier 2", async () => {
    await expect(
      queryAs(pool, DAVE, `insert into public.client_users (client_id, user_id) values ($1,$2)`, [ids.c2, ids.dave]),
    ).rejects.toThrow(/row-level security/);
  });

  it("supplier 1 cannot make themselves an admin", async () => {
    await expect(
      queryAs(pool, DAVE, `insert into public.admin_users (user_id) values ($1)`, [ids.dave]),
    ).rejects.toThrow(/row-level security/);
  });

  it("supplier 1 cannot delete enquiries (only the admin can, for GDPR requests)", async () => {
    const res = await queryAs(pool, DAVE, `delete from public.enquiries where id = $1`, [ids.e1]);
    expect(res.rowCount).toBe(0);
    const adminRes = await queryAs(pool, ADMIN, `delete from public.enquiries where id = $1`, [ids.e1]);
    expect(adminRes.rowCount).toBe(1);
  });

  it("supplier 1 cannot remove an unsubscribe (they are permanent)", async () => {
    const res = await queryAs(pool, DAVE, `delete from public.suppressions where client_id = $1`, [ids.c1]);
    expect(res.rowCount).toBe(0);
  });

  it("supplier 1 can edit their own details and enquiries", async () => {
    const a = await queryAs(pool, DAVE, `update public.clients set business_name = 'Dave Discos Ltd' where id = $1`, [ids.c1]);
    expect(a.rowCount).toBe(1);
    const b = await queryAs(pool, DAVE, `update public.enquiries set status = 'booked' where id = $1`, [ids.e1]);
    expect(b.rowCount).toBe(1);
  });

  it("supplier 1 cannot change admin-only fields (slug, pause switch)", async () => {
    await expect(
      queryAs(pool, DAVE, `update public.clients set automations_paused = true where id = $1`, [ids.c1]),
    ).rejects.toThrow(/Only an admin/);
    await expect(
      queryAs(pool, DAVE, `update public.clients set slug = 'stolen-slug' where id = $1`, [ids.c1]),
    ).rejects.toThrow(/Only an admin/);
  });

  it("supplier 1 cannot write to the audit log", async () => {
    await expect(
      queryAs(pool, DAVE, `insert into public.audit_log (client_id, actor, action) values ($1,'x','fake')`, [ids.c1]),
    ).rejects.toThrow(/row-level security/);
  });

  it("not-logged-in visitors cannot insert enquiries directly", async () => {
    await expect(
      queryAs(pool, ANON, `insert into public.enquiries (client_id, source) values ($1,'form')`, [ids.c1]),
    ).rejects.toThrow(/row-level security/);
  });
});
