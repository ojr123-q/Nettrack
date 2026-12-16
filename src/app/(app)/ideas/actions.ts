"use server";
/** "Write new ideas" on the Ideas page. */
import { revalidatePath } from "next/cache";
import { actorLabel, requireViewer } from "@/lib/auth";
import { requestIdeas, SUPPLIER_GENERATIONS_PER_MONTH } from "@/lib/ideas";
import { errorText } from "@/lib/log";
import { monthKey, thisMonth } from "@/lib/schedule";
import { adminDb } from "@/lib/supabase/admin";
import { userDb } from "@/lib/supabase/server";
import type { Client } from "@/lib/types";

export type IdeasState = { ok?: string; error?: string };

export async function requestIdeasAction(_: IdeasState, form: FormData): Promise<IdeasState> {
  try {
    const viewer = await requireViewer();
    const clientId = String(form.get("clientId"));
    // Row Level Security: a supplier can only see (and so only ask for) their own business.
    const db = await userDb();
    const { data: visible } = await db.from("clients").select("id").eq("id", clientId).maybeSingle();
    if (!visible) return { error: "Business not found." };
    const { data } = await adminDb().from("clients").select("*").eq("id", clientId).single();
    const client = data as Client;
    const month = thisMonth();
    if (!viewer.isAdmin) {
      // AI costs money: suppliers get a few goes a month. (You don't have a limit.)
      const { data: row } = await adminDb().from("content_ideas").select("generations")
        .eq("client_id", clientId).eq("month", monthKey(month)).maybeSingle();
      if ((row?.generations ?? 0) >= SUPPLIER_GENERATIONS_PER_MONTH) {
        return { error: `You've had ${SUPPLIER_GENERATIONS_PER_MONTH} sets of ideas this month. New ones arrive on the 1st.` };
      }
    }
    const message = await requestIdeas(client, month, { actor: actorLabel(viewer), manual: true });
    revalidatePath("/ideas");
    return { ok: message };
  } catch (e) {
    return { error: errorText(e) };
  }
}
