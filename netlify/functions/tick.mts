/**
 * Netlify runs this every minute. It asks the app to write and send
 * everything that's due (instant replies, approved messages, follow-ups).
 * Netlify fills in process.env.URL with your site's address automatically.
 */
export default async function tick() {
  const base = process.env.APP_URL || process.env.URL;
  const res = await fetch(`${base}/api/cron`, {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.CRON_SECRET}` },
  });
  const body = await res.text();
  console.log(`[tick] ${res.status} ${body.slice(0, 500)}`);
}

export const config = { schedule: "* * * * *" };
