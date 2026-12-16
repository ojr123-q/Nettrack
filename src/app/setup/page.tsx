/**
 * /setup: a checklist of which settings are filled in on Netlify, so you can
 * see your progress from your phone. Shows setting NAMES only, never values.
 * Once the site is fully set up (settings + database), it just says so and
 * links to the login page, so it gives nothing away to visitors.
 */
import Link from "next/link";
import { createClient } from "@supabase/supabase-js";
import { coreReady, setupChecklist } from "@/lib/setup-status";

export const dynamic = "force-dynamic";
export const metadata = { title: "Setup – Nettrack", robots: { index: false } };

/** Can we reach the database, and has the setup file been run? */
async function databaseCheck(): Promise<{ ok: boolean; message: string }> {
  try {
    const db = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    // heartbeats comes from the last setup step, so if it exists, everything before it does too.
    const { error } = await db.from("heartbeats").select("name").limit(1);
    if (!error) return { ok: true, message: "Connected, and the database is set up." };
    if (/does not exist|schema cache|PGRST205|42P01/i.test(`${error.code} ${error.message}`)) {
      return { ok: false, message: "Connected, but the tables aren't there yet: paste supabase/setup-all.sql into Supabase → SQL Editor and press Run." };
    }
    return { ok: false, message: "Can't use the database: check the Supabase URL and service_role key are copied exactly." };
  } catch {
    return { ok: false, message: "Can't reach the database: check the Supabase URL is copied exactly." };
  }
}

export default async function SetupPage() {
  const groups = setupChecklist(process.env);
  const ready = coreReady(groups);
  const db = ready ? await databaseCheck() : null;

  if (ready && db?.ok) {
    return (
      <main className="mx-auto w-full max-w-xl space-y-4 px-4 py-10">
        <h1 className="text-2xl font-bold">✅ Nettrack is set up</h1>
        <p>The settings and database are ready.</p>
        <Link href="/login" className="inline-block rounded-lg bg-brand-600 px-4 py-2 font-semibold text-white">Log in</Link>
        <p className="text-sm text-gray-600">After logging in, <strong>Logs → System health</strong> shows anything still to do.</p>
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-xl space-y-6 px-4 py-10">
      <div>
        <h1 className="text-2xl font-bold">Setup checklist</h1>
        <p className="mt-1 text-sm text-gray-600">
          Add missing settings in Netlify → <strong>Site configuration → Environment variables</strong>,
          then <strong>Deploys → Trigger deploy</strong>, and refresh this page.
        </p>
      </div>
      {groups.map((g, gi) => (
        <section key={g.title} className="rounded-xl border bg-white p-4">
          <h2 className="font-bold">{g.title}</h2>
          <p className="text-sm text-gray-600">{g.note}</p>
          <ul className="mt-3 space-y-2">
            {g.items.map((i) => (
              <li key={i.name} className="flex gap-2 text-sm">
                <span aria-hidden>{i.ok ? "✅" : "❌"}</span>
                <span>
                  <code className="break-all font-semibold">{i.name}</code>
                  {!i.ok && <span className="block text-gray-600">{i.help}</span>}
                </span>
              </li>
            ))}
            {gi === 0 && db && (
              <li className="flex gap-2 text-sm">
                <span aria-hidden>{db.ok ? "✅" : "❌"}</span>
                <span><strong>Database</strong><span className="block text-gray-600">{db.message}</span></span>
              </li>
            )}
          </ul>
        </section>
      ))}
    </main>
  );
}
