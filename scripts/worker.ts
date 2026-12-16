/**
 * LOCAL SCHEDULER for your laptop (Netlify does this for you when live).
 * Run it in a second terminal next to `npm run dev`:
 *
 *   npm run worker
 *
 * Every 30 seconds it asks the app to write and send whatever is due.
 */
const base = process.env.APP_URL || "http://localhost:3000";
const secret = process.env.CRON_SECRET;
if (!secret) {
  console.error("CRON_SECRET is missing from .env.local");
  process.exit(1);
}

async function tick() {
  try {
    const res = await fetch(`${base}/api/cron`, { method: "POST", headers: { authorization: `Bearer ${secret}` } });
    const json = (await res.json()) as { processed?: number; results?: { outcome: string }[]; error?: string };
    const time = new Date().toLocaleTimeString("en-GB");
    if (json.error) console.log(`${time}  ✗ ${json.error}`);
    else if (json.processed) console.log(`${time}  processed ${json.processed}: ${json.results?.map((r) => r.outcome).join(", ")}`);
    else console.log(`${time}  nothing due`);
  } catch {
    console.log("Can't reach the app – is `npm run dev` running?");
  }
}
console.log(`Scheduler running against ${base} (Ctrl+C to stop)`);
tick();
setInterval(tick, 30_000);
