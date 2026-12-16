/**
 * Phase 2 database checks:
 *   - suppliers can't see or change each other's review requests or reports
 *   - the "who is due a review request?" rule picks exactly the right couples
 */
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import type { Pool } from "pg";
import { createTestDatabase, queryAs, type Actor } from "./helpers";

const ids = {
  admin: "00000000-0000-0000-0000-00000000000a",
  dave: "00000000-0000-0000-0000-0000000000d1",
  lens: "00000000-0000-0000-0000-0000000000e2",
  c1: "10000000-0000-0000-0000-000000000001", // Dave's Discos (has a review link)
  c2: "20000000-0000-0000-0000-000000000002", // Lens & Lace (has a review link)
  c3: "30000000-0000-0000-0000-000000000003", // No Link Ltd (no review link)
  c4: "40000000-0000-0000-0000-000000000004", // Paused Co (paused)
};
const ADMIN: Actor = { role: "authenticated", userId: ids.admin };
const DAVE: Actor = { role: "authenticated", userId: ids.dave };
const LENS: Actor = { role: "authenticated", userId: ids.lens };
const ANON: Actor = { role: "anon", userId: null };

let pool: Pool;

/** Add an enquiry and return its id. `weddingDaysAgo` null = no wedding date. */
async function enquiry(
  clientId: string,
  name: string,
  opts: { status?: string; weddingDaysAgo?: number | null; email?: string | null } = {},
): Promise<string> {
  const { rows } = await pool.query<{ id: string }>(
    `insert into public.enquiries (client_id, source, couple_name, email, status, wedding_date)
     values ($1, 'manual', $2, $3, $4,
             case when $5::int is null then null
                  else (now() at time zone 'Europe/London')::date - $5::int end)
     returning id`,
    [clientId, name, opts.email === undefined ? `${name.toLowerCase()}@test` : opts.email, opts.status ?? "booked", opts.weddingDaysAgo === undefined ? 10 : opts.weddingDaysAgo],
  );
  return rows[0].id;
}

const named: Record<string, string> = {};

beforeAll(async () => {
  pool = await createTestDatabase();
  await pool.query(
    `insert into auth.users (id, email) values ($1,'admin@test'),($2,'dave@test'),($3,'lens@test')`,
    [ids.admin, ids.dave, ids.lens],
  );
  await pool.query(`insert into public.admin_users (user_id) values ($1)`, [ids.admin]);
  await pool.query(
    `insert into public.clients (id, slug, business_name, business_type, sign_off_name, contact_email, google_review_link, automations_paused, review_delay_days)
     values ($1,'daves-discos','Dave''s Discos','dj','Dave','dave@test','https://g.page/r/dave',false,7),
            ($2,'lens-and-lace','Lens & Lace','photographer','Priya','lens@test','https://g.page/r/lens',false,14),
            ($3,'no-link','No Link Ltd','florist','Nia','nia@test',null,false,7),
            ($4,'paused-co','Paused Co','band','Pat','pat@test','https://g.page/r/pat',true,7)`,
    [ids.c1, ids.c2, ids.c3, ids.c4],
  );
  await pool.query(`insert into public.client_users (client_id, user_id) values ($1,$2),($3,$4)`, [ids.c1, ids.dave, ids.c2, ids.lens]);

  // --- Dave (7-day delay) ---
  named.due = await enquiry(ids.c1, "Due", { weddingDaysAgo: 10 }); // ✓ due
  named.exactlyToday = await enquiry(ids.c1, "Exact", { weddingDaysAgo: 7 }); // ✓ due today
  named.tooSoon = await enquiry(ids.c1, "Soon", { weddingDaysAgo: 3 }); // ✗ only 3 days ago
  named.future = await enquiry(ids.c1, "Future", { weddingDaysAgo: -30 }); // ✗ wedding not happened
  named.notBooked = await enquiry(ids.c1, "Lost", { status: "lost" }); // ✗ not booked
  named.noDate = await enquiry(ids.c1, "NoDate", { weddingDaysAgo: null }); // ✗ no date
  named.noEmail = await enquiry(ids.c1, "NoEmail", { email: null }); // ✗ no email
  named.ancient = await enquiry(ids.c1, "Ancient", { weddingDaysAgo: 400 }); // ✗ over a year ago
  named.unsub = await enquiry(ids.c1, "Unsub"); // ✗ unsubscribed
  named.asked = await enquiry(ids.c1, "Asked"); // ✗ already has a request
  await pool.query(`insert into public.suppressions (client_id, email) values ($1, 'unsub@test')`, [ids.c1]);
  await pool.query(
    `insert into public.review_requests (client_id, enquiry_id, to_email, status, sent_at)
     values ($1, $2, 'asked@test', 'sent', now())`,
    [ids.c1, named.asked],
  );
  // --- Lens (14-day delay) ---
  named.lensTooSoon = await enquiry(ids.c2, "LensSoon", { weddingDaysAgo: 10 }); // ✗ needs 14 days
  named.lensDue = await enquiry(ids.c2, "LensDue", { weddingDaysAgo: 20 }); // ✓
  await pool.query(
    `insert into public.review_requests (client_id, enquiry_id, to_email) values ($1, $2, 'lensdue@test')`,
    [ids.c2, named.lensDue],
  );
  named.lensDue2 = await enquiry(ids.c2, "LensDueTwo", { weddingDaysAgo: 30 }); // ✓
  // --- No review link / paused ---
  named.noLink = await enquiry(ids.c3, "NoLink"); // ✗ supplier has no review link
  named.paused = await enquiry(ids.c4, "Paused"); // ✗ supplier is paused

  await pool.query(
    `insert into public.monthly_reports (client_id, month, status, stats) values ($1,'2026-11-01','sent','{}'),($2,'2026-11-01','sent','{}')`,
    [ids.c1, ids.c2],
  );
}, 60_000);

afterAll(async () => {
  await pool?.end();
});

describe("who is due a review request", () => {
  it("picks exactly the right couples", async () => {
    const { rows } = await pool.query<{ enquiry_id: string }>(`select enquiry_id from public.review_candidates()`);
    const got = rows.map((r) => r.enquiry_id).sort();
    expect(got).toEqual([named.due, named.exactlyToday, named.lensDue2].sort());
  });

  it("returns emails so we know where to send", async () => {
    const { rows } = await pool.query<{ email: string }>(`select email from public.review_candidates() order by email`);
    expect(rows.map((r) => r.email)).toEqual(["due@test", "exact@test", "lensduetwo@test"]);
  });

  it("can't be run by logged-in users or visitors (server only)", async () => {
    await expect(queryAs(pool, DAVE, `select * from public.review_candidates()`)).rejects.toThrow(/permission denied/);
    await expect(queryAs(pool, ANON, `select * from public.review_candidates()`)).rejects.toThrow(/permission denied/);
  });

  it("never allows two review requests for the same couple", async () => {
    await expect(
      pool.query(`insert into public.review_requests (client_id, enquiry_id, to_email) values ($1,$2,'asked@test')`, [ids.c1, named.asked]),
    ).rejects.toThrow(/duplicate key/);
  });

  it("won't link a review request to another supplier's couple", async () => {
    await expect(
      pool.query(`insert into public.review_requests (client_id, enquiry_id, to_email) values ($1,$2,'x@test')`, [ids.c2, named.due]),
    ).rejects.toThrow(/foreign key/);
  });

  it("gives every review request its own unguessable click code", async () => {
    const { rows } = await pool.query<{ click_token: string }>(`select click_token from public.review_requests`);
    expect(rows.length).toBe(2);
    expect(rows.every((r) => /^[a-f0-9]{32}$/.test(r.click_token))).toBe(true);
    expect(new Set(rows.map((r) => r.click_token)).size).toBe(rows.length);
  });

  it("only stores reports against the 1st of a month", async () => {
    await expect(
      pool.query(`insert into public.monthly_reports (client_id, month) values ($1,'2026-11-15')`, [ids.c1]),
    ).rejects.toThrow(/check constraint/);
  });
});

describe("Phase 2 security", () => {
  for (const table of ["review_requests", "monthly_reports"]) {
    it(`supplier 1 only sees their own ${table}`, async () => {
      const { rows } = await queryAs<{ client_id: string }>(pool, DAVE, `select client_id from public.${table}`);
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((r) => r.client_id === ids.c1)).toBe(true);
    });
    it(`supplier 2 only sees their own ${table}`, async () => {
      const { rows } = await queryAs<{ client_id: string }>(pool, LENS, `select client_id from public.${table}`);
      expect(rows.length).toBeGreaterThan(0);
      expect(rows.every((r) => r.client_id === ids.c2)).toBe(true);
    });
    it(`a visitor who isn't logged in sees nothing in ${table}`, async () => {
      const { rows } = await queryAs(pool, ANON, `select * from public.${table}`);
      expect(rows).toHaveLength(0);
    });
    it(`the admin sees everyone's ${table}`, async () => {
      const { rows } = await queryAs<{ client_id: string }>(pool, ADMIN, `select distinct client_id from public.${table}`);
      expect(rows).toHaveLength(2);
    });
  }

  it("supplier 1 cannot cancel supplier 2's review request", async () => {
    const res = await queryAs(pool, DAVE, `update public.review_requests set status = 'cancelled' where client_id = $1`, [ids.c2]);
    expect(res.rowCount).toBe(0);
  });

  it("supplier 1 can cancel their own review request", async () => {
    const res = await queryAs(pool, DAVE, `update public.review_requests set status = 'cancelled' where client_id = $1`, [ids.c1]);
    expect(res.rowCount).toBe(1);
  });

  it("suppliers cannot create review requests themselves (the server does)", async () => {
    await expect(
      queryAs(pool, DAVE, `insert into public.review_requests (client_id, enquiry_id, to_email) values ($1,$2,'due@test')`, [ids.c1, named.due]),
    ).rejects.toThrow(/row-level security/);
  });

  it("suppliers cannot write or change reports", async () => {
    await expect(
      queryAs(pool, DAVE, `insert into public.monthly_reports (client_id, month) values ($1,'2026-10-01')`, [ids.c1]),
    ).rejects.toThrow(/row-level security/);
    const res = await queryAs(pool, DAVE, `update public.monthly_reports set status = 'failed' where client_id = $1`, [ids.c1]);
    expect(res.rowCount).toBe(0);
  });
});
