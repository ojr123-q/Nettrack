"use server";
/** Saving a supplier's profile (onboarding and later edits). */
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { actorLabel, requireAdmin, requireViewer } from "@/lib/auth";
import { readClientForm, slugify } from "@/lib/client-form";
import { audit, errorText } from "@/lib/log";
import { userDb } from "@/lib/supabase/server";

export type FormState = { errors?: string[]; ok?: string };

/** Turn database jargon into something readable. */
function friendlyDbError(message: string): string {
  if (message.includes("twilio_number")) return "That text number is already used by another business.";
  return message;
}

export async function createClientAction(_: FormState, form: FormData): Promise<FormState> {
  const viewer = await requireAdmin();
  const { data, errors } = readClientForm(form);
  if (errors.length) return { errors };

  const db = await userDb();
  // Find a free slug: daves-discos, daves-discos-2, ...
  const base = slugify(String(form.get("slug") || data.business_name));
  let slug = base;
  for (let i = 2; i < 50; i++) {
    const { data: taken } = await db.from("clients").select("id").eq("slug", slug).maybeSingle();
    if (!taken) break;
    slug = `${base}-${i}`;
  }
  const { data: created, error } = await db.from("clients").insert({ ...data, slug }).select("id").single();
  if (error || !created) return { errors: [`Could not save: ${friendlyDbError(error?.message ?? "")}`] };
  await audit({ clientId: created.id, actor: actorLabel(viewer), action: "client.created" });
  redirect(`/clients/${created.id}?created=1`);
}

export async function updateClientAction(_: FormState, form: FormData): Promise<FormState> {
  try {
    const viewer = await requireViewer();
    const id = String(form.get("id"));
    const { data, errors } = readClientForm(form);
    if (errors.length) return { errors };
    if (!viewer.isAdmin) {
      // Suppliers can't change these; leave the saved values alone.
      delete data.login_email;
      delete data.baseline_reply_hours;
      delete data.plan;
      delete data.sms_enabled;
      delete data.twilio_number;
      delete data.forward_to_phone;
    }
    const db = await userDb();
    const { data: updated, error } = await db.from("clients").update(data).eq("id", id).select("id").maybeSingle();
    if (error) return { errors: [friendlyDbError(error.message)] };
    if (!updated) return { errors: ["You don't have access to this business."] };
    await audit({ clientId: id, actor: actorLabel(viewer), action: "client.updated" });
    revalidatePath(`/clients/${id}`);
    revalidatePath("/settings");
    return { ok: "Saved. New replies will use these details straight away." };
  } catch (e) {
    return { errors: [errorText(e)] };
  }
}

export async function togglePauseAction(form: FormData) {
  const viewer = await requireAdmin();
  const id = String(form.get("id"));
  const paused = form.get("paused") === "true";
  const db = await userDb();
  // Remember it was YOU who paused, so a Stripe payment never switches it back on by itself.
  await db.from("clients").update({ automations_paused: paused, paused_reason: paused ? "admin" : null }).eq("id", id);
  await audit({ clientId: id, actor: actorLabel(viewer), action: paused ? "client.paused" : "client.resumed" });
  revalidatePath(`/clients/${id}`);
}
