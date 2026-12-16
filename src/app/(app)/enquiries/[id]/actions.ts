"use server";
/**
 * Buttons on the enquiry page. Every action first checks the logged-in
 * person may see this enquiry/message (via Row Level Security), THEN acts.
 */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { after } from "next/server";
import { actorLabel, requireAdmin, requireViewer } from "@/lib/auth";
import {
  approveMessage, deleteEnquiry, getClient, getEnquiry, onStatusChanged, rejectMessage, runDueWork, stopSequence,
} from "@/lib/engine";
import { errorText } from "@/lib/log";
import { cancelReviewRequest, stopReviewReminder } from "@/lib/reviews";
import { sendTextNow } from "@/lib/sms/texts";
import { userDb } from "@/lib/supabase/server";
import { STATUSES, type Client, type Enquiry, type EnquiryStatus } from "@/lib/types";

export type ActionState = { ok?: string; error?: string };

/** Returns the message row only if this person is allowed to see it. */
async function visibleMessage(messageId: string) {
  const db = await userDb();
  const { data } = await db.from("messages").select("id, enquiry_id").eq("id", messageId).maybeSingle();
  if (!data) throw new Error("Message not found, or you don't have access to it.");
  return data as { id: string; enquiry_id: string };
}

export async function approveAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const viewer = await requireViewer();
    const m = await visibleMessage(String(form.get("messageId")));
    const body = form.get("body");
    await approveMessage(m.id, {
      editedBody: typeof body === "string" ? body : undefined,
      actor: actorLabel(viewer),
      userId: viewer.userId,
    });
    after(() => runDueWork({ onlyEnquiryId: m.enquiry_id }).catch(console.error));
    revalidatePath(`/enquiries/${m.enquiry_id}`);
    return { ok: "Approved – sending now." };
  } catch (e) {
    return { error: errorText(e) };
  }
}

export async function rejectAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const viewer = await requireViewer();
    const m = await visibleMessage(String(form.get("messageId")));
    await rejectMessage(m.id, { actor: actorLabel(viewer) });
    revalidatePath(`/enquiries/${m.enquiry_id}`);
    return { ok: "OK – that message won't be sent." };
  } catch (e) {
    return { error: errorText(e) };
  }
}

export async function updateEnquiryAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const viewer = await requireViewer();
    const id = String(form.get("enquiryId"));
    const status = String(form.get("status")) as EnquiryStatus;
    if (!(status in STATUSES)) return { error: "Unknown status." };
    const valueText = String(form.get("value") ?? "").replace(/[£,\s]/g, "");
    const value_pence = valueText ? Math.round(Number(valueText) * 100) : null;
    if (value_pence !== null && (!Number.isFinite(value_pence) || value_pence < 0)) {
      return { error: "Value must be a number of pounds, e.g. 1250" };
    }
    const dateText = String(form.get("wedding_date") ?? "").trim();
    if (dateText && !/^\d{4}-\d{2}-\d{2}$/.test(dateText)) return { error: "Please choose a valid wedding date." };
    const db = await userDb();
    const { data: before } = await db.from("enquiries").select("status").eq("id", id).maybeSingle();
    if (!before) return { error: "Enquiry not found." };
    const { error } = await db.from("enquiries")
      .update({ status, value_pence, wedding_date: dateText || null }).eq("id", id);
    if (error) return { error: error.message };
    if (before.status !== status) await onStatusChanged(id, status, actorLabel(viewer));
    revalidatePath(`/enquiries/${id}`);
    return { ok: "Saved." };
  } catch (e) {
    return { error: errorText(e) };
  }
}

export async function stopFollowUpsAction(form: FormData) {
  const viewer = await requireViewer();
  const id = String(form.get("enquiryId"));
  const db = await userDb();
  const { data } = await db.from("enquiries").select("id").eq("id", id).maybeSingle();
  if (!data) throw new Error("Enquiry not found.");
  await stopSequence(id, "Stopped by hand", actorLabel(viewer));
  revalidatePath(`/enquiries/${id}`);
}

export async function clearAttentionAction(form: FormData) {
  await requireViewer();
  const id = String(form.get("enquiryId"));
  const db = await userDb();
  await db.from("enquiries").update({ needs_attention: null }).eq("id", id);
  revalidatePath(`/enquiries/${id}`);
}

/** UK GDPR: delete a couple's data on request. Admin only. */
export async function deleteEnquiryAction(form: FormData) {
  const viewer = await requireAdmin();
  const id = String(form.get("enquiryId"));
  if (form.get("confirm") !== "DELETE") throw new Error('Type DELETE to confirm.');
  await deleteEnquiry(id, actorLabel(viewer));
  redirect("/pipeline");
}

/** Returns the review request only if this person is allowed to see it (Row Level Security). */
async function visibleReview(reviewId: string) {
  const db = await userDb();
  const { data } = await db.from("review_requests").select("id, enquiry_id").eq("id", reviewId).maybeSingle();
  if (!data) throw new Error("Review request not found.");
  return data as { id: string; enquiry_id: string };
}

/** "Don't ask this couple for a review" (only before it's been sent). */
export async function cancelReviewAction(form: FormData) {
  const viewer = await requireViewer();
  const r = await visibleReview(String(form.get("reviewId")));
  await cancelReviewRequest(r.id, actorLabel(viewer));
  revalidatePath(`/enquiries/${r.enquiry_id}`);
}

/** "Don't send the reminder". */
export async function stopReviewReminderAction(form: FormData) {
  const viewer = await requireViewer();
  const r = await visibleReview(String(form.get("reviewId")));
  await stopReviewReminder(r.id, actorLabel(viewer));
  revalidatePath(`/enquiries/${r.enquiry_id}`);
}

/** "Send a text" on the enquiry page (Pro): goes from the business's Nettrack number. */
export async function sendTextAction(_: ActionState, form: FormData): Promise<ActionState> {
  try {
    const viewer = await requireViewer();
    const id = String(form.get("enquiryId"));
    // Row Level Security: only works if this person can see the enquiry.
    const db = await userDb();
    const { data: visible } = await db.from("enquiries").select("id").eq("id", id).maybeSingle();
    if (!visible) return { error: "Enquiry not found, or you don't have access to it." };
    const enquiry: Enquiry = await getEnquiry(id);
    const client: Client = await getClient(enquiry.client_id);
    const { outcome } = await sendTextNow({
      client, enquiry, kind: "manual", body: String(form.get("body") ?? ""), actor: actorLabel(viewer),
    });
    revalidatePath(`/enquiries/${id}`);
    return outcome === "sent" ? { ok: "Text sent." } : { error: `Not sent: ${outcome}.` };
  } catch (e) {
    return { error: errorText(e) };
  }
}
