// Joins every file in supabase/migrations into ONE file, supabase/setup-all.sql,
// so a brand-new Supabase project can be set up with a single paste.
// Run: npm run db:setup-file   (a test checks it's kept up to date)
import fs from "node:fs";
import path from "node:path";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
export function buildSetupSql() {
  const dir = path.join(root, "supabase/migrations");
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".sql")).sort();
  const parts = files.map((f) => `-- ===== ${f} =====\n${fs.readFileSync(path.join(dir, f), "utf8").trim()}\n`);
  return (
    "-- Nettrack: COMPLETE database setup for a NEW Supabase project.\n" +
    "-- Paste this whole file into Supabase → SQL Editor → New query, then press Run. Once only.\n" +
    "-- (Made automatically from supabase/migrations by `npm run db:setup-file`. Don't edit by hand.)\n\n" +
    parts.join("\n")
  );
}
if (process.argv[1] && import.meta.url.endsWith(path.basename(process.argv[1]))) {
  fs.writeFileSync(path.join(root, "supabase/setup-all.sql"), buildSetupSql());
  console.log("Wrote supabase/setup-all.sql");
}
