/**
 * The "Leave a review" link in review emails points here first.
 *
 * Why not straight to Google? So we can count the click (and cancel the
 * reminder). We count it with a tiny bit of JavaScript rather than on the
 * first page load, because some email security scanners "click" every link
 * in an email automatically – they load the page but don't run JavaScript,
 * so they don't get counted as a real couple.
 */
import { escapeHtml } from "@/lib/email/templates";
import { recordReviewClick, reviewLinkTarget } from "@/lib/reviews";

function page(html: string, status = 200) {
  return new Response(`<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex"><title>Leave a review</title></head><body style="font-family:Arial,Helvetica,sans-serif;text-align:center;padding:48px 16px;color:#222">${html}</body></html>`, {
    status,
    headers: { "content-type": "text/html; charset=utf-8", "cache-control": "no-store" },
  });
}

export async function GET(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const target = await reviewLinkTarget(token);
  if (!target || !/^https?:\/\//i.test(target)) {
    return page("<p>Sorry, this review link isn't working any more.</p>", 404);
  }
  const safe = escapeHtml(target);
  return page(`<p>Taking you to the review page…</p>
<p><a href="${safe}" style="color:#7c3aed">Click here if nothing happens</a></p>
<script>
fetch(location.pathname, { method: "POST", keepalive: true }).catch(function () {}).finally(function () {
  location.replace(${JSON.stringify(target).replace(/</g, "\\u003c")});
});
</script>`);
}

export async function POST(_: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const ok = await recordReviewClick(token);
  return Response.json({ ok }, { status: ok ? 200 : 404 });
}
