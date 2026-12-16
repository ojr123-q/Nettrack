"use server";
/** Adding an enquiry by hand (e.g. from a phone call or a wedding fair). */
import { redirect } from "next/navigation";
import { after } from "next/server";
import { actorLabel, requireViewer } from "@/lib/auth";
import { createEnquiry, runDueWork } from "@/lib/engine";
import { EnquiryInput, firstError, formToObject } from "@/lib/enquiry-input";
import { errorText } from "@/lib/log";
import { userDb } from "@/lib/supabase/server";

export type NewEnquiryState = { error?: string };

export async function addEnquiryAction(_: NewEnquiryState, form: FormData): Promise<NewEnquiryState> {
  const viewer = await requireViewer();
  const clientId = String(form.get("client_id") ?? "");
  // Permission check: can this person see that client? (Row Level Security)
  const db = await userDb();
  const { data: client } = await db.from("clients").select("id").eq("id", clientId).maybeSingle();
  if (!client) return { error: "Choose a client." };
  if (form.get("consent") !== "on") {
    return { error: "You can only add couples who contacted the supplier first (UK PECR rules)." };
  }
  const parsed = EnquiryInput.safeParse(formToObject(form));
  if (!parsed.success) return { error: firstError(parsed.error) };
  const valueText = String(form.get("value") ?? "").replace(/[£,\s]/g, "");
  const pastCustomer = form.get("kind") === "past_customer";
  if (pastCustomer && !parsed.data.wedding_date) {
    return { error: "Add the wedding date for a past customer, so we know when to ask for a review." };
  }

  let enquiryId: string;
  try {
    const { enquiry, queued } = await createEnquiry(
      clientId,
      {
        ...parsed.data,
        source: "manual",
        value_pence: valueText ? Math.round(Number(valueText) * 100) || null : null,
        skipReply: pastCustomer || form.get("send_reply") !== "on",
        pastCustomer,
      },
      actorLabel(viewer),
    );
    enquiryId = enquiry.id;
    if (queued) after(() => runDueWork({ onlyEnquiryId: enquiry.id }).catch(console.error));
  } catch (e) {
    return { error: errorText(e) };
  }
  redirect(`/enquiries/${enquiryId}`);
}
