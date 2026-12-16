"use server";
import { revalidatePath } from "next/cache";
import { actorLabel, requireAdmin } from "@/lib/auth";
import { runDueWork } from "@/lib/engine";
import { audit } from "@/lib/log";
import { adminDb } from "@/lib/supabase/admin";

/** "Run now" button: process everything that's due straight away. */
export async function runNowAction() {
  await requireAdmin();
  await runDueWork({ timeBudgetMs: 25_000 });
  revalidatePath("/logs");
}

/** Put a failed message back in the queue. */
export async function retryMessageAction(form: FormData) {
  const viewer = await requireAdmin();
  const id = String(form.get("messageId"));
  const { data } = await adminDb()
    .from("messages")
    .update({ status: "scheduled", attempts: 0, error: null, scheduled_for: new Date().toISOString() })
    .eq("id", id).eq("status", "failed").select("client_id, enquiry_id").maybeSingle();
  if (data) await audit({ clientId: data.client_id, enquiryId: data.enquiry_id, actor: actorLabel(viewer), action: "message.retried" });
  revalidatePath("/logs");
}
