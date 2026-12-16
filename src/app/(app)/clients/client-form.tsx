"use client";
/**
 * The supplier onboarding / "My details" form.
 * Grouped into short sections so it can be filled in quickly on a call.
 */
import { useActionState } from "react";
import { buttonClass, Card, Field, Notice } from "@/components/ui";
import { faqsToText, packagesToText, toneExamplesToText } from "@/lib/client-form";
import { displayPhone } from "@/lib/phone";
import { BUSINESS_TYPES, type Client } from "@/lib/types";
import { createClientAction, updateClientAction, type FormState } from "./actions";

export function ClientForm({ client, isAdmin }: { client?: Client; isAdmin: boolean }) {
  const [state, action, pending] = useActionState<FormState, FormData>(
    client ? updateClientAction : createClientAction,
    {},
  );
  const c = client;
  return (
    <form action={action} className="space-y-4">
      {c && <input type="hidden" name="id" value={c.id} />}

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">1. The business</h2>
        <Field label="Business name *"><input name="business_name" required defaultValue={c?.business_name} /></Field>
        <Field label="Type *">
          <select name="business_type" defaultValue={c?.business_type ?? "dj"}>
            {Object.entries(BUSINESS_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </Field>
        <Field label="Area covered"><input name="area_covered" defaultValue={c?.area_covered ?? ""} placeholder="West Midlands, up to 60 miles from Birmingham" /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Website"><input name="website" type="url" defaultValue={c?.website ?? ""} placeholder="https://" /></Field>
          <Field label="Instagram"><input name="instagram" defaultValue={c?.instagram ?? ""} placeholder="@handle" /></Field>
        </div>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">2. Packages and prices</h2>
        <Field label="Packages" hint="One per line:  Name | starting price | what's included">
          <textarea name="packages" rows={4} defaultValue={c ? packagesToText(c.packages) : ""} placeholder={"Silver | 695 | 5 hours, standard lighting\nGold | 895 | 7 hours, uplighting, MC services"} />
        </Field>
        <label className="flex items-center gap-2 font-normal">
          <input type="checkbox" name="share_prices" defaultChecked={c?.share_prices ?? true} className="h-5 w-5" />
          The AI may give a price guide (&quot;packages start from £…&quot;)
        </label>
        <Field label="Deposit"><input name="deposit_info" defaultValue={c?.deposit_info ?? ""} placeholder="£150 deposit to secure the date, balance 4 weeks before" /></Field>
        <Field label="Booking process"><textarea name="booking_process" rows={2} defaultValue={c?.booking_process ?? ""} placeholder="Quick call, then contract and deposit online" /></Field>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">3. Their voice</h2>
        <Field label="3–5 real past replies *" hint="Paste replies they've actually sent couples. Put a line with just --- between each one.">
          <textarea name="tone_examples" rows={10} defaultValue={c ? toneExamplesToText(c.tone_examples) : ""} />
        </Field>
        <Field label="FAQs" hint={"Q: question\nA: answer   (leave a blank line between each)"}>
          <textarea name="faqs" rows={6} defaultValue={c ? faqsToText(c.faqs) : ""} placeholder={"Q: Do you bring your own equipment?\nA: Yes, everything is included."} />
        </Field>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">4. Availability and links</h2>
        <Field label="Availability calendar link" hint="Leave empty for “I'll check the diary and confirm personally”.">
          <input name="calendar_link" type="url" defaultValue={c?.calendar_link ?? ""} placeholder="https://" />
        </Field>
        <Field label="Booking link (call or meeting)"><input name="booking_link" type="url" defaultValue={c?.booking_link ?? ""} placeholder="https://calendly.com/..." /></Field>
        <Field label="Contract link"><input name="contract_link" type="url" defaultValue={c?.contract_link ?? ""} placeholder="https://" /></Field>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">5. Sign-off and contact</h2>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Sign-off name *"><input name="sign_off_name" required defaultValue={c?.sign_off_name} placeholder="Dave" /></Field>
          <Field label="Phone"><input name="phone" type="tel" defaultValue={c?.phone ?? ""} /></Field>
        </div>
        <Field label="Email signature" hint="Added under every email. Leave empty to use business name, phone and website.">
          <textarea name="email_signature" rows={3} defaultValue={c?.email_signature ?? ""} />
        </Field>
        <Field label="Contact email *" hint="Their normal inbox: approval requests and couples' replies go here.">
          <input name="contact_email" type="email" required defaultValue={c?.contact_email} />
        </Field>
        {isAdmin && (
          <Field label="Login email" hint="Only if they log in with a different email from the one above.">
            <input name="login_email" type="email" defaultValue={c?.login_email ?? ""} />
          </Field>
        )}
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">6. How replies are sent</h2>
        <div className="space-y-2">
          <label className="flex items-start gap-2 font-normal">
            <input type="radio" name="reply_mode" value="approve" defaultChecked={(c?.reply_mode ?? "approve") === "approve"} className="mt-1 h-5 w-5" />
            <span><strong>Approve first</strong>: they get an email with Approve / Edit / Don&apos;t send buttons for each first reply.</span>
          </label>
          <label className="flex items-start gap-2 font-normal">
            <input type="radio" name="reply_mode" value="auto" defaultChecked={c?.reply_mode === "auto"} className="mt-1 h-5 w-5" />
            <span><strong>Auto-send</strong>: replies go straight out (anything the safety checker isn&apos;t sure about still waits for approval).</span>
          </label>
        </div>
        <label className="flex items-center gap-2 font-normal">
          <input type="checkbox" name="followups_need_approval" defaultChecked={c?.followups_need_approval ?? false} className="h-5 w-5" />
          In Approve-first mode, approve follow-ups too
        </label>
        <Field label="Follow-up days" hint="Days after the first reply. The last one is the polite “closing the file” email.">
          <input name="followup_days" defaultValue={(c?.followup_days ?? [2, 5, 10, 21]).join(", ")} />
        </Field>
      </Card>

      <Card className="space-y-3">
        <h2 className="text-lg font-bold">7. Reviews and reporting</h2>
        <Field label="Google review link"><input name="google_review_link" type="url" defaultValue={c?.google_review_link ?? ""} placeholder="https://g.page/r/..." /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Ask for a review this many days after the wedding"><input name="review_delay_days" type="number" min={0} max={60} defaultValue={c?.review_delay_days ?? 7} /></Field>
          {isAdmin && (
            <Field label="Their reply time before joining (hours)" hint="For the monthly “before vs after” report.">
              <input name="baseline_reply_hours" inputMode="decimal" defaultValue={c?.baseline_reply_hours ?? ""} placeholder="e.g. 18" />
            </Field>
          )}
        </div>
      </Card>

      {(isAdmin || c?.plan === "pro") && (
        <Card className="space-y-3">
          <h2 className="text-lg font-bold">8. Texts and missed calls <span className="text-sm font-normal text-gray-500">(Pro plan)</span></h2>
          {isAdmin && (
            <>
              <Field label="Plan" hint="Set automatically when they pay through Stripe. Change it here for clients you bill another way.">
                <select name="plan" defaultValue={c?.plan ?? "starter"}>
                  <option value="starter">Starter</option>
                  <option value="pro">Pro (texts, missed calls, content ideas)</option>
                </select>
              </Field>
              <label className="flex items-center gap-2 font-normal">
                <input type="checkbox" name="sms_enabled" defaultChecked={c?.sms_enabled ?? false} className="h-5 w-5" />
                Switch on texts and missed-call text-back
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Their text number (from Twilio)" hint="The UK number you bought for them in Twilio (README → Twilio).">
                  <input name="twilio_number" inputMode="tel" defaultValue={displayPhone(c?.twilio_number)} placeholder="07700 900123" />
                </Field>
                <Field label="Ring this phone first (optional)" hint="Fill in if couples will ring the Twilio number: it rings this phone for 20 seconds, then texts back if unanswered. Leave empty if their own mobile diverts missed calls to the Twilio number.">
                  <input name="forward_to_phone" inputMode="tel" defaultValue={displayPhone(c?.forward_to_phone)} placeholder="07123 456789" />
                </Field>
              </div>
            </>
          )}
          <Field label="Missed-call text (optional)" hint="What we text someone whose call was missed. Leave empty for: “Hi, it's [name] from [business]. Sorry I missed your call! Are you enquiring about a wedding? Reply with your date and venue and I'll get straight back to you.”">
            <textarea name="missed_call_text" rows={3} maxLength={320} defaultValue={c?.missed_call_text ?? ""} />
          </Field>
        </Card>
      )}

      {state.errors && state.errors.length > 0 && (
        <Notice kind="error"><ul className="list-disc pl-5">{state.errors.map((e) => <li key={e}>{e}</li>)}</ul></Notice>
      )}
      {state.ok && <Notice kind="success">{state.ok}</Notice>}
      <button className={buttonClass("primary", "w-full sm:w-auto")} disabled={pending}>
        {pending ? "Saving…" : c ? "Save changes" : "Create client"}
      </button>
    </form>
  );
}
