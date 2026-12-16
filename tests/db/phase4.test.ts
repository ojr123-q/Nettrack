/**
 * Phase 4 database checks: phone numbers are tidied the same way as in the
 * app, suppliers only see their own texts / missed calls / ideas and can't
 * write them, they can't change the phone setup, and the safety nets hold.
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Pool } from "pg";
import { ukMobile } from "@/lib/phone";
import { createTestDatabase, queryAs, type Actor } from "./helpers";

const ids = {
  admin: "00000000-0000-0000-0000-00000000000a",
  dave: "00000000-0000-0000-0000-0000000000d1",
  lena: "00000000-0000-0000-0000-0000000000d2",
  c1: "10000000-0000-0000-0000-000000000001",
  c2: "10000000-0000-0000-0000-000000000002",
  e1: "20000000-0000-0000-0000-000000000001",
  e2: "20000000-0000-0000-0000-000000000002",
};
const ADMIN: Actor = { role: "authenticated", userId: ids.admin };
const DAVE: Actor = { role: "authenticated", userId: ids.dave };
const ANON: Actor = { role: "anon", userId: null };

let pool: Pool;

beforeAll(async () => {
  pool = await createTestDatabase();
  await pool.query(`insert into auth.users (id, email) values ($1,'admin@test'),($2,'dave@test'),($3,'lena@test')`, [ids.admin, ids.dave, ids.lena]);
  await pool.query(`insert into public.admin_users (user_id) values ($1)`, [ids.admin]);
  await pool.query(
    `insert into public.clients (id, slug, business_name, business_type, sign_off_name, contact_email, plan, sms_enabled, twilio_number)
     values ($1,'daves-discos','Dave''s Discos','dj','Dave','dave@test','pro',true,'+447700900001'),
            ($2,'lens-and-lace','Lens & Lace','photographer','Lena','lena@test','pro',true,'+447700900002')`,
    [ids.c1, ids.c2],
  );
  await pool.query(`insert into public.client_users (client_id, user_id) values ($1,$2),($3,$4)`, [ids.c1, ids.dave, ids.c2, ids.lena]);
  await pool.query(
    `insert into public.enquiries (id, client_id, source, couple_name, phone) values
       ($1,$2,'phone','Jess & Marcus','07700 900123'), ($3,$4,'sms','Amy & Leo','+44 (0)7700 900456')`,
    [ids.e1, ids.c1, ids.e2, ids.c2],
  );
  await pool.query(
    `insert into public.texts (client_id, enquiry_id, direction, kind, status, to_phone, body) values
       ($1,$2,'outbound','missed_call','sent','+447700900123','Sorry I missed your call'),
       ($3,$4,'inbound','couple_text','received',null,'Is June free?')`,
    [ids.c1, ids.e1, ids.c2, ids.e2],
  );
  await pool.query(`insert into public.sms_optouts (client_id, phone) values ($1,'+447700900777'),($2,'+447700900888')`, [ids.c1, ids.c2]);
  await pool.query(
    `insert into public.missed_calls (call_sid, client_id, enquiry_id, from_phone) values ('CA1',$1,$2,'+447700900123'),('CA2',$3,$4,'+447700900456')`,
    [ids.c1, ids.e1, ids.c2, ids.e2],
  );
  await pool.query(
    `insert into public.content_ideas (client_id, month, status, ideas) values ($1,'2026-12-01','ready','{"theme":"x","ideas":[]}'),($2,'2026-12-01','ready','{"theme":"y","ideas":[]}')`,
    [ids.c1, ids.c2],
  );
}, 60_000);

afterAll(async () => {
  await pool?.end();
});

describe("phone numbers", () => {
  it("the database tidies numbers exactly like the app does", async () => {
    const inputs = [
      "07700 900123", "+44 7700 900123", "+44 (0)7700 900123", "447700900123", "0044 7700 900123",
      "0121 496 0000", "+1 415 555 0100", "", "abc", "0770090012", "(07700) 900-123",
    ];
    for (const p of inputs) {
      const { rows } = await pool.query(`select public.uk_mobile($1) as m`, [p]);
      expect(rows[0].m, p).toBe(ukMobile(p));
    }
  });
  it("each enquiry's mobile is worked out automatically", async () => {
    const { rows } = await pool.query(`select mobile from public.enquiries where id in ($1,$2) order by id`, [ids.e1, ids.e2]);
    expect(rows.map((r) => r.mobile)).toEqual(["+447700900123", "+447700900456"]);
  });
  it("a text number must be a UK number, and can't belong to two businesses", async () => {
    await expect(pool.query(`update public.clients set twilio_number='07700900001' where id=$1`, [ids.c2])).rejects.toThrow(/check/);
    await expect(pool.query(`update public.clients set twilio_number='+447700900001' where id=$1`, [ids.c2])).rejects.toThrow(/unique|duplicate/);
  });
});

describe("who can see what", () => {
  it.each(["texts", "sms_optouts", "missed_calls", "content_ideas"])("%s: a supplier sees only their own; the public sees nothing", async (table) => {
    const dave = await queryAs<{ client_id: string }>(pool, DAVE, `select client_id from public.${table}`);
    expect(dave.rowCount).toBe(1);
    expect(dave.rows[0].client_id).toBe(ids.c1);
    expect((await queryAs(pool, ANON, `select * from public.${table}`)).rowCount).toBe(0);
    expect((await queryAs(pool, ADMIN, `select * from public.${table}`)).rowCount).toBe(2);
  });

  it("suppliers can't send, change or delete texts themselves (only the server can)", async () => {
    await expect(queryAs(pool, DAVE,
      `insert into public.texts (client_id, enquiry_id, direction, kind, status, body) values ($1,$2,'outbound','manual','scheduled','hi')`,
      [ids.c1, ids.e1])).rejects.toThrow();
    const upd = await queryAs(pool, DAVE, `update public.texts set body='changed'`);
    expect(upd.rowCount).toBe(0);
    const del = await queryAs(pool, DAVE, `delete from public.texts`);
    expect(del.rowCount).toBe(0);
  });

  it("suppliers can't remove a STOP (opt-outs are permanent)", async () => {
    const del = await queryAs(pool, DAVE, `delete from public.sms_optouts`);
    expect(del.rowCount).toBe(0);
    expect((await pool.query(`select count(*)::int as n from public.sms_optouts`)).rows[0].n).toBe(2);
  });
});

describe("phone setup is admin-only", () => {
  it.each([
    ["sms_enabled", "false"],
    ["twilio_number", "'+447700900555'"],
    ["forward_to_phone", "'+447700900666'"],
  ])("a supplier can't change %s", async (col, value) => {
    await expect(queryAs(pool, DAVE, `update public.clients set ${col} = ${value} where id = $1`, [ids.c1]))
      .rejects.toThrow(/Only an admin/);
  });
  it("but can change their own missed-call wording", async () => {
    const res = await queryAs(pool, DAVE, `update public.clients set missed_call_text = 'Sorry! Text me your date.' where id = $1`, [ids.c1]);
    expect(res.rowCount).toBe(1);
  });
  it("the admin can change the phone setup", async () => {
    const res = await queryAs(pool, ADMIN, `update public.clients set forward_to_phone = '+441214960000' where id = $1`, [ids.c1]);
    expect(res.rowCount).toBe(1);
  });
});

describe("safety nets", () => {
  it("at most one automatic first-reply text and one follow-up text per enquiry", async () => {
    const ins = (kind: string) => pool.query(
      `insert into public.texts (client_id, enquiry_id, direction, kind, status, to_phone, body) values ($1,$2,'outbound',$3,'scheduled','+447700900123','hi')`,
      [ids.c1, ids.e1, kind]);
    await ins("reply");
    await expect(ins("reply")).rejects.toThrow(/unique|duplicate/);
    await ins("follow_up");
    await expect(ins("follow_up")).rejects.toThrow(/unique|duplicate/);
    await ins("manual");
    await ins("manual"); // texts typed by a person aren't limited this way
  });
  it("the same missed call can't be handled twice", async () => {
    await expect(pool.query(`insert into public.missed_calls (call_sid, client_id) values ('CA1',$1)`, [ids.c1])).rejects.toThrow(/duplicate/);
  });
  it("a text can't point at another business's enquiry", async () => {
    await expect(pool.query(
      `insert into public.texts (client_id, enquiry_id, direction, kind, status, body) values ($1,$2,'outbound','manual','scheduled','hi')`,
      [ids.c1, ids.e2])).rejects.toThrow(/foreign key/);
  });
  it("content ideas are one row per business per month (the 1st)", async () => {
    await expect(pool.query(`insert into public.content_ideas (client_id, month, status) values ($1,'2026-12-01','generating')`, [ids.c1])).rejects.toThrow(/duplicate/);
    await expect(pool.query(`insert into public.content_ideas (client_id, month, status) values ($1,'2026-12-15','generating')`, [ids.c1])).rejects.toThrow(/check/);
  });
  it("deleting an enquiry deletes its texts (UK GDPR)", async () => {
    await pool.query(`delete from public.enquiries where id=$1`, [ids.e2]);
    const { rows } = await pool.query(`select count(*)::int as n from public.texts where enquiry_id=$1`, [ids.e2]);
    expect(rows[0].n).toBe(0);
  });
});
