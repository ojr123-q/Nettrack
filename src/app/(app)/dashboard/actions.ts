"use server";
import { revalidatePath } from "next/cache";
import { requireAdmin } from "@/lib/auth";
import { userDb } from "@/lib/supabase/server";

/** Tick off a demo request once you've contacted them (admin only). */
export async function markDemoHandledAction(form: FormData) {
  await requireAdmin();
  const db = await userDb();
  await db.from("demo_requests").update({ handled: true }).eq("id", String(form.get("id")));
  revalidatePath("/dashboard");
}
