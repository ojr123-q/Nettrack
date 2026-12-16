"use server";
/** Approve / reject straight from the email link (no login needed: the link is signed). */
import { after } from "next/server";
import { approveMessage, rejectMessage, runDueWork } from "@/lib/engine";
import { env } from "@/lib/env";
import { errorText } from "@/lib/log";
import { adminDb } from "@/lib/supabase/admin";
import { verifyToken } from "@/lib/tokens";

export type LinkState = { ok?: string; error?: string };

async function messageFromToken(token: string) {
  const payload = verifyToken(token, env.appSecret);
  if (!payload || payload.t !== "approve") throw new Error("This link has expired. Please approve from your dashboard instead.");
  const { data } = await adminDb().from("messages").select("id, enquiry_id, client_id").eq("id", payload.m).maybeSingle();
  if (!data) throw new Error("This message no longer exists.");
  const { data: client } = await adminDb().from("clients").select("contact_email").eq("id", data.client_id).single();
  return { ...data, actor: `supplier-link:${client?.contact_email ?? "unknown"}` };
}

export async function approveByLink(token: string, _: LinkState, form: FormData): Promise<LinkState> {
  try {
    const m = await messageFromToken(token);
    await approveMessage(m.id, { editedBody: String(form.get("body") ?? ""), actor: m.actor });
    after(() => runDueWork({ onlyEnquiryId: m.enquiry_id }).catch(console.error));
    return { ok: "Approved! It's being sent now." };
  } catch (e) {
    return { error: errorText(e) };
  }
}

export async function rejectByLink(token: string): Promise<LinkState> {
  try {
    const m = await messageFromToken(token);
    await rejectMessage(m.id, { actor: m.actor });
    return { ok: "Done – it won't be sent." };
  } catch (e) {
    return { error: errorText(e) };
  }
}
