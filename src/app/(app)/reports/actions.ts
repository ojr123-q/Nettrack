"use server";
/** "Send this report now" on the Reports page (admin only). */
import { revalidatePath } from "next/cache";
import { actorLabel, requireAdmin } from "@/lib/auth";
import { errorText } from "@/lib/log";
import { sendMonthlyReport } from "@/lib/reports";
import { parseMonth } from "@/lib/schedule";
import { adminDb } from "@/lib/supabase/admin";
import type { Client } from "@/lib/types";

export type SendState = { ok?: string; error?: string };

export async function sendReportAction(_: SendState, form: FormData): Promise<SendState> {
  try {
    const viewer = await requireAdmin();
    const month = parseMonth(String(form.get("month")));
    if (!month) return { error: "Choose a month." };
    const { data } = await adminDb().from("clients").select("*").eq("id", String(form.get("clientId"))).maybeSingle();
    if (!data) return { error: "Client not found." };
    const client = data as Client;
    await sendMonthlyReport(client, month, actorLabel(viewer));
    revalidatePath("/reports");
    return { ok: `Report emailed to ${client.contact_email}.` };
  } catch (e) {
    return { error: errorText(e) };
  }
}
