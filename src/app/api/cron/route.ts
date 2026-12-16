/**
 * The scheduler calls this every minute (Netlify scheduled function, or
 * `npm run worker` on your laptop). It writes and sends everything that's due.
 * Protected by CRON_SECRET so strangers can't trigger it.
 */
import { env } from "@/lib/env";
import { runDueWork } from "@/lib/engine";
import { errorText, logEvent } from "@/lib/log";

export const maxDuration = 26;

export async function POST(request: Request) {
  if (request.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return Response.json({ error: "Unauthorised" }, { status: 401 });
  }
  try {
    const results = await runDueWork({ timeBudgetMs: 18_000 });
    return Response.json({ ok: true, processed: results.length, results });
  } catch (e) {
    await logEvent("error", "scheduler", `Scheduler run failed: ${errorText(e)}`);
    return Response.json({ ok: false, error: errorText(e) }, { status: 500 });
  }
}
