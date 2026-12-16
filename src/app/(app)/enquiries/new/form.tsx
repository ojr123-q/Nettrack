"use client";
import { useActionState } from "react";
import { buttonClass, Card, Field, Notice } from "@/components/ui";
import { addEnquiryAction, type NewEnquiryState } from "./actions";

export function NewEnquiryForm({ clients, defaultClient }: { clients: { id: string; business_name: string }[]; defaultClient?: string }) {
  const [state, action, pending] = useActionState<NewEnquiryState, FormData>(addEnquiryAction, {});
  return (
    <form action={action}>
      <Card className="space-y-3">
        <Field label="Client">
          <select name="client_id" defaultValue={defaultClient ?? clients[0]?.id}>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.business_name}</option>)}
          </select>
        </Field>
        <Field label="Couple's names *"><input name="couple_name" required placeholder="Amy & Ben" /></Field>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Email *"><input name="email" type="email" required /></Field>
          <Field label="Phone"><input name="phone" type="tel" /></Field>
          <Field label="Wedding date"><input name="wedding_date" type="date" /></Field>
          <Field label="Venue"><input name="venue" /></Field>
          <Field label="Guests"><input name="guest_count" inputMode="numeric" /></Field>
          <Field label="Budget"><input name="budget" /></Field>
        </div>
        <Field label="What they said"><textarea name="message" rows={4} /></Field>
        <Field label="Value (£)" hint="Optional: what this booking would be worth."><input name="value" inputMode="decimal" /></Field>
        <label className="flex items-start gap-2 font-normal">
          <input type="checkbox" name="consent" required className="mt-1 h-5 w-5" />
          <span>This couple contacted the supplier first (required by UK PECR rules).</span>
        </label>
        <label className="flex items-start gap-2 font-normal">
          <input type="checkbox" name="send_reply" defaultChecked className="mt-1 h-5 w-5" />
          <span>Send the instant AI reply and follow-ups (untick if the supplier has already replied).</span>
        </label>
        {state.error && <Notice kind="error">{state.error}</Notice>}
        <button className={buttonClass("primary", "w-full")} disabled={pending}>{pending ? "Saving…" : "Add enquiry"}</button>
      </Card>
    </form>
  );
}
