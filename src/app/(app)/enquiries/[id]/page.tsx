/**
 * One enquiry: the couple's details, every email in and out, and the
 * buttons to approve replies, change the status, or stop follow-ups.
 */
import { notFound } from "next/navigation";
import { requireViewer } from "@/lib/auth";
import { FLAG_LABELS, type Flag } from "@/lib/ai/guardrails";
import { userDb } from "@/lib/supabase/server";
import { coupleLabel, displayPhone } from "@/lib/phone";
import { REVIEW_REMINDER_DAYS, reviewDueDate } from "@/lib/schedule";
import { smsBlockedReason } from "@/lib/sms/texts";
import {
  formatWeddingDate, REVIEW_STATUS_LABELS, type Client, type Enquiry, type Message, type ReviewRequest, type Text,
} from "@/lib/types";
import { buttonClass, Card, Notice, Page, StatusBadge } from "@/components/ui";
import {
  cancelReviewAction, clearAttentionAction, deleteEnquiryAction, stopFollowUpsAction, stopReviewReminderAction,
} from "./actions";
import { ApprovalForm, SendTextForm, StatusForm } from "./forms";

const TEXT_KIND_LABEL: Record<string, string> = {
  reply: "Text with first reply",
  follow_up: "Follow-up text",
  missed_call: "Missed-call text",
  manual: "Text",
  couple_text: "They texted",
};

const KIND_LABEL: Record<string, string> = {
  initial_reply: "First reply",
  follow_up: "Follow-up",
  closing: "Closing message",
  couple_reply: "Couple replied",
  manual: "Manual",
};
const STATUS_LABEL: Record<string, string> = {
  scheduled: "Scheduled",
  pending_approval: "Waiting for approval",
  approved: "Approved – sending",
  sending: "Sending…",
  sent: "Sent",
  failed: "Failed",
  rejected: "Not sent (rejected)",
  cancelled: "Cancelled",
  received: "Received",
};

function when(ts: string | null) {
  if (!ts) return "";
  return new Date(ts).toLocaleString("en-GB", {
    day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London",
  });
}

export default async function EnquiryPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const viewer = await requireViewer();
  const db = await userDb();
  const { data: e } = await db.from("enquiries").select("*").eq("id", id).maybeSingle();
  if (!e) notFound();
  const enquiry = e as Enquiry;
  const [{ data: client }, { data: msgs }, { data: rev }, { data: txts }, { data: optout }] = await Promise.all([
    db.from("clients")
      .select("business_name, slug, google_review_link, review_delay_days, plan, sms_enabled, twilio_number, automations_paused")
      .eq("id", enquiry.client_id).single(),
    db.from("messages").select("*").eq("enquiry_id", id).order("created_at", { ascending: true }),
    db.from("review_requests").select("*").eq("enquiry_id", id).maybeSingle(),
    db.from("texts").select("*").eq("enquiry_id", id).order("created_at", { ascending: true }),
    enquiry.mobile
      ? db.from("sms_optouts").select("phone").eq("client_id", enquiry.client_id).eq("phone", enquiry.mobile).maybeSingle()
      : Promise.resolve({ data: null }),
  ]);
  const texts = (txts ?? []) as Text[];
  const messages = (msgs ?? []) as Message[];
  const c = client as Pick<Client, "business_name" | "slug" | "google_review_link" | "review_delay_days" | "plan" | "sms_enabled" | "twilio_number" | "automations_paused">;
  // Texts (Pro): can we text this couple from the business's number?
  const textsOn = !smsBlockedReason(c);
  const canText = textsOn && !!enquiry.mobile && !optout;
  const review = rev as ReviewRequest | null;

  return (
    <Page title={coupleLabel(enquiry)} actions={<StatusBadge status={enquiry.status} />}>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-2">
          {enquiry.needs_attention && (
            <Notice kind="warning">
              <strong>Needs attention:</strong> {enquiry.needs_attention}
              <form action={clearAttentionAction} className="mt-2">
                <input type="hidden" name="enquiryId" value={id} />
                <button className="underline">Mark as dealt with</button>
              </form>
            </Notice>
          )}

          <Card>
            <h2 className="mb-2 font-bold">Emails</h2>
            {messages.length === 0 && <p className="text-sm text-gray-500">No emails yet.</p>}
            <ol className="space-y-3">
              {messages.map((m) => (
                <li key={m.id} className={`rounded-xl border p-3 ${m.direction === "inbound" ? "border-brand-100 bg-brand-50" : "border-gray-200"}`}>
                  <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm">
                    <span className="font-semibold">{KIND_LABEL[m.kind]}{m.kind === "follow_up" ? ` ${m.step}` : ""}</span>
                    <span className={m.status === "failed" ? "font-semibold text-red-700" : "text-gray-500"}>
                      {STATUS_LABEL[m.status]} {m.status === "sent" || m.status === "received" ? when(m.sent_at) : m.status === "scheduled" ? `for ${when(m.scheduled_for)}` : ""}
                    </span>
                  </div>
                  {m.ai_flags.length > 0 && m.status !== "sent" && (
                    <Notice kind="warning">⚠ {m.ai_flags.map((f) => FLAG_LABELS[f as Flag] ?? f).join("; ")}</Notice>
                  )}
                  {m.error && m.status !== "sent" && <p className="text-sm text-red-700">{m.error}</p>}
                  {m.status === "pending_approval" ? (
                    <ApprovalForm messageId={m.id} body={m.body ?? ""} isFollowUp={m.kind !== "initial_reply"} />
                  ) : m.body ? (
                    <p className="whitespace-pre-wrap text-sm">{m.body}</p>
                  ) : (
                    <p className="text-sm italic text-gray-400">Will be written when it&apos;s due.</p>
                  )}
                </li>
              ))}
            </ol>
          </Card>

          {(texts.length > 0 || textsOn) && (
            <Card>
              <h2 className="mb-2 font-bold">Texts</h2>
              {texts.length === 0 && <p className="mb-2 text-sm text-gray-500">No texts yet.</p>}
              <ol className="mb-3 space-y-2">
                {texts.map((t) => (
                  <li key={t.id} className={`rounded-xl border p-3 ${t.direction === "inbound" ? "border-brand-100 bg-brand-50" : "border-gray-200"}`}>
                    <div className="mb-1 flex flex-wrap justify-between gap-2 text-sm">
                      <span className="font-semibold">{TEXT_KIND_LABEL[t.kind]}</span>
                      <span className={t.status === "failed" ? "font-semibold text-red-700" : "text-gray-500"}>
                        {STATUS_LABEL[t.status]} {t.status === "sent" || t.status === "received" ? when(t.sent_at) : t.status === "scheduled" ? `for ${when(t.scheduled_for)}` : ""}
                      </span>
                    </div>
                    {t.error && t.status !== "sent" && <p className="text-sm text-red-700">{t.error}</p>}
                    <p className="whitespace-pre-wrap text-sm">{t.body}</p>
                  </li>
                ))}
              </ol>
              {canText ? (
                <SendTextForm enquiryId={id} />
              ) : (
                <p className="text-sm text-gray-500">
                  {optout ? "They've opted out of texts (replied STOP), so we won't text them again."
                    : !enquiry.mobile ? "No UK mobile number for this couple, so we can't text them."
                    : "Texts are switched off for this business."}
                </p>
              )}
            </Card>
          )}

          <Card>
            <h2 className="mb-2 font-bold">Their enquiry</h2>
            <p className="whitespace-pre-wrap text-sm">{enquiry.message ?? "(no message)"}</p>
          </Card>
        </div>

        <div className="space-y-4">
          <Card>
            <StatusForm
              enquiryId={id}
              status={enquiry.status}
              valuePounds={enquiry.value_pence ? String(enquiry.value_pence / 100) : ""}
              weddingDate={enquiry.wedding_date ?? ""}
            />
          </Card>
          {(review || enquiry.status === "booked") && (
            <Card>
              <h2 className="mb-2 font-bold">Review request</h2>
              <ReviewBox enquiry={enquiry} client={c} review={review} />
            </Card>
          )}
          <Card>
            <h2 className="mb-2 font-bold">Details</h2>
            <dl className="space-y-1 text-sm">
              {viewer.isAdmin && <div><dt className="inline text-gray-500">Client: </dt><dd className="inline">{c.business_name}</dd></div>}
              <div><dt className="inline text-gray-500">Wedding: </dt><dd className="inline">{formatWeddingDate(enquiry.wedding_date)}</dd></div>
              <div><dt className="inline text-gray-500">Venue: </dt><dd className="inline">{enquiry.venue ?? "—"}</dd></div>
              <div><dt className="inline text-gray-500">Guests: </dt><dd className="inline">{enquiry.guest_count ?? "—"}</dd></div>
              <div><dt className="inline text-gray-500">Budget: </dt><dd className="inline">{enquiry.budget ?? "—"}</dd></div>
              <div><dt className="inline text-gray-500">Email: </dt><dd className="inline break-all">{enquiry.email ?? "—"}</dd></div>
              <div><dt className="inline text-gray-500">Phone: </dt><dd className="inline">{enquiry.phone ? <a className="underline" href={`tel:${enquiry.phone}`}>{displayPhone(enquiry.phone)}</a> : "—"}</dd></div>
              <div><dt className="inline text-gray-500">Came in: </dt><dd className="inline">{when(enquiry.received_at)} via {enquiry.source}</dd></div>
              <div><dt className="inline text-gray-500">Follow-ups: </dt><dd className="inline">{enquiry.sequence_active ? "On" : "Stopped"}</dd></div>
            </dl>
            {enquiry.sequence_active && (
              <form action={stopFollowUpsAction} className="mt-3">
                <input type="hidden" name="enquiryId" value={id} />
                <button className={buttonClass("secondary", "w-full")}>Stop follow-ups</button>
              </form>
            )}
          </Card>
          {viewer.isAdmin && (
            <Card className="border-red-200">
              <h2 className="mb-1 font-bold text-red-700">Delete this couple&apos;s data</h2>
              <p className="mb-2 text-xs text-gray-500">For UK GDPR erasure requests. Deletes the enquiry and every email. This can&apos;t be undone. (Unsubscribes are kept so we never email them again.)</p>
              <form action={deleteEnquiryAction} className="space-y-2">
                <input type="hidden" name="enquiryId" value={id} />
                <input name="confirm" required pattern="DELETE" placeholder="Type DELETE to confirm" />
                <button className={buttonClass("danger", "w-full")}>Delete permanently</button>
              </form>
            </Card>
          )}
        </div>
      </div>
    </Page>
  );
}

/** What's happening with this couple's review request, and the buttons to change it. */
function ReviewBox({ enquiry, client, review }: {
  enquiry: Enquiry;
  client: Pick<Client, "google_review_link" | "review_delay_days">;
  review: ReviewRequest | null;
}) {
  if (!review) {
    if (!client.google_review_link) return <p className="text-sm text-gray-500">Add a Google review link to this supplier&apos;s details to ask booked couples for reviews.</p>;
    if (!enquiry.wedding_date) return <p className="text-sm text-gray-500">Add the wedding date above and we&apos;ll ask for a review {client.review_delay_days} days after it.</p>;
    if (!enquiry.email) return <p className="text-sm text-gray-500">No email address, so we can&apos;t ask for a review.</p>;
    return (
      <p className="text-sm">
        We&apos;ll ask for a review on <strong>{formatWeddingDate(reviewDueDate(enquiry.wedding_date, client.review_delay_days))}</strong>
        {" "}(between 8am and 8pm), with one reminder {REVIEW_REMINDER_DAYS} days later if they haven&apos;t clicked.
      </p>
    );
  }
  return (
    <div className="space-y-2 text-sm">
      <p className="font-semibold">{REVIEW_STATUS_LABELS[review.status]}</p>
      <dl className="space-y-1">
        {review.status === "scheduled" && review.next_action_at && <div><dt className="inline text-gray-500">Sending: </dt><dd className="inline">{when(review.next_action_at)}</dd></div>}
        {review.sent_at && <div><dt className="inline text-gray-500">Sent: </dt><dd className="inline">{when(review.sent_at)}</dd></div>}
        {review.status === "sent" && review.next_action_at && <div><dt className="inline text-gray-500">Reminder due: </dt><dd className="inline">{when(review.next_action_at)}</dd></div>}
        {review.reminder_sent_at && <div><dt className="inline text-gray-500">Reminder sent: </dt><dd className="inline">{when(review.reminder_sent_at)}</dd></div>}
        {review.clicked_at && <div><dt className="inline text-gray-500">First click: </dt><dd className="inline">{when(review.clicked_at)} ({review.click_count} click{review.click_count === 1 ? "" : "s"})</dd></div>}
      </dl>
      {review.error && review.status !== "clicked" && <p className="text-gray-500">{review.error}</p>}
      {review.status === "scheduled" && (
        <form action={cancelReviewAction}>
          <input type="hidden" name="reviewId" value={review.id} />
          <button className={buttonClass("secondary", "w-full")}>Don&apos;t ask for a review</button>
        </form>
      )}
      {review.status === "sent" && review.next_action_at && (
        <form action={stopReviewReminderAction}>
          <input type="hidden" name="reviewId" value={review.id} />
          <button className={buttonClass("secondary", "w-full")}>Don&apos;t send the reminder</button>
        </form>
      )}
    </div>
  );
}
