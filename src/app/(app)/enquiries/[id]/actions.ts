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
  approveMessage, deleteEnquiry, onStatusChanged, rejectMessage, runDueWork, stopSequence,
} from "@/lib/engine";
import { errorText } from "@/lib/log";
import { userDb } from "@/lib/supabase/server";
import { STATUSES, type EnquiryStatus } from "@/lib/types";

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
    const db = await userDb();
    const { data: before } = await db.from("enquiries").select("status").eq("id", id).maybeSingle();
    if (!before) return { error: "Enquiry not found." };
    const { error } = await db.from("enquiries").update({ status, value_pence }).eq("id", id);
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
