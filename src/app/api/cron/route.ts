/**
 * The scheduler calls this every minute (Netlify scheduled function, or
 * `npm run worker` on your laptop). It does everything that's due:
 *   1. replies and follow-ups (Phase 1)
 *   2. review requests and their reminders (Phase 2)
 *   3. monthly reports, from 9am on the 1st (Phase 2)
 *   4. text messages that are due (Phase 4)
 *   5. monthly social content ideas: start new ones, collect finished ones (Phase 4)
 * Protected by CRON_SECRET so strangers can't trigger it.
 */
import { env } from "@/lib/env";
import { runDueWork } from "@/lib/engine";
import { errorText, logEvent } from "@/lib/log";
import { runMonthlyReports } from "@/lib/reports";
import { runMonthlyIdeas } from "@/lib/ideas";
import { planReviewRequests, processDueReviews } from "@/lib/reviews";
import { runDueTexts } from "@/lib/sms/texts";
import { adminDb } from "@/lib/supabase/admin";

export const maxDuration = 26;

/** Run one job; if it breaks, log it and carry on with the others. */
async function safely<T>(name: string, job: () => Promise<T>): Promise<T | { error: string }> {
  try {
    return await job();
  } catch (e) {
    await logEvent("error", "scheduler", `${name} failed: ${errorText(e)}`);
    return { error: errorText(e) };
  }
}

export async function POST(request: Request) {
  if (request.headers.get("authorization") !== `Bearer ${env.cronSecret}`) {
    return Response.json({ error: "Unauthorised" }, { status: 401 });
  }
  const deadline = Date.now() + 18_000; // finish well inside the hosting time limit

  // Replies come first: they're the most time-sensitive.
  const messages = await safely("Replies and follow-ups", () => runDueWork({ timeBudgetMs: 12_000 }));
  const reviewsPlanned = await safely("Planning review requests", () => planReviewRequests());
  const reviews = await safely("Review requests", () => processDueReviews({ deadline }));
  const reports = await safely("Monthly reports", () => runMonthlyReports({ deadline, limit: 5 }));
  const texts = await safely("Text messages", () => runDueTexts({ deadline }));
  const ideas = Date.now() < deadline ? await safely("Content ideas", () => runMonthlyIdeas()) : null;

  const count = (x: unknown) => (Array.isArray(x) ? x.length : 0);
  const results = ([messages, reviews, reports, texts] as unknown[]).flatMap((x) => (Array.isArray(x) ? (x as { outcome: string }[]) : []));
  const errors = [messages, reviewsPlanned, reviews, reports, texts, ideas]
    .filter((x): x is { error: string } => !!x && typeof x === "object" && "error" in x)
    .map((x) => x.error);

  // Stamp "the background job ran" so the health check can spot it stopping.
  // (If stamping fails, just log it: it must never stop the real work.)
  await adminDb().from("heartbeats").upsert({
    name: "scheduler",
    ran_at: new Date().toISOString(),
    ok: errors.length === 0,
    detail: errors.length ? errors.join(" | ").slice(0, 500) : null,
  }).then(({ error }) => { if (error) console.error("heartbeat failed:", error.message); });

  return Response.json(
    {
      ok: errors.length === 0,
      processed: count(messages) + count(reviews) + count(reports) + count(texts),
      reviewsPlanned: typeof reviewsPlanned === "number" ? reviewsPlanned : 0,
      ...(ideas && "started" in ideas && (ideas.started || ideas.collected) ? { ideas } : {}),
      results,
      ...(errors.length ? { error: errors.join(" | ") } : {}),
    },
    { status: errors.length ? 500 : 200 },
  );
}
