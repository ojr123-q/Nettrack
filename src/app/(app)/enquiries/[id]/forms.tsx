"use client";
/** Interactive forms on the enquiry page (they show "Saved" / error messages). */
import { useActionState } from "react";
import { buttonClass, Notice } from "@/components/ui";
import { STATUSES } from "@/lib/types";
import { approveAction, rejectAction, sendTextAction, updateEnquiryAction, type ActionState } from "./actions";

export function ApprovalForm({ messageId, body, isFollowUp }: { messageId: string; body: string; isFollowUp: boolean }) {
  const [approveState, approve, approving] = useActionState<ActionState, FormData>(approveAction, {});
  const [rejectState, reject, rejecting] = useActionState<ActionState, FormData>(rejectAction, {});
  const state = approveState.ok || approveState.error ? approveState : rejectState;
  if (approveState.ok || rejectState.ok) return <Notice kind="success">{approveState.ok ?? rejectState.ok}</Notice>;
  return (
    <div className="space-y-2">
      <form action={approve} className="space-y-2">
        <input type="hidden" name="messageId" value={messageId} />
        <label htmlFor={`body-${messageId}`} className="text-sm">You can edit the text before sending:</label>
        <textarea id={`body-${messageId}`} name="body" defaultValue={body} rows={10} />
        <button className={buttonClass("success", "w-full")} disabled={approving || rejecting}>
          {approving ? "Sending…" : "✓ Approve & send"}
        </button>
      </form>
      <form action={reject}>
        <input type="hidden" name="messageId" value={messageId} />
        <button className={buttonClass("secondary", "w-full")} disabled={approving || rejecting}>
          {isFollowUp ? "✕ Don't send (and stop follow-ups)" : "✕ Don't send – I'll reply myself"}
        </button>
      </form>
      {state.error && <Notice kind="error">{state.error}</Notice>}
    </div>
  );
}

export function StatusForm({ enquiryId, status, valuePounds, weddingDate }: { enquiryId: string; status: string; valuePounds: string; weddingDate: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(updateEnquiryAction, {});
  return (
    <form action={action} className="space-y-3">
      <input type="hidden" name="enquiryId" value={enquiryId} />
      <div className="grid grid-cols-2 gap-3">
        <div>
          <label htmlFor="status">Status</label>
          <select id="status" name="status" defaultValue={status}>
            {Object.entries(STATUSES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="value">Value (£)</label>
          <input id="value" name="value" inputMode="decimal" defaultValue={valuePounds} placeholder="e.g. 1250" />
        </div>
      </div>
      <div>
        <label htmlFor="wedding_date">Wedding date</label>
        <input id="wedding_date" name="wedding_date" type="date" defaultValue={weddingDate} />
      </div>
      <button className={buttonClass("primary", "w-full")} disabled={pending}>{pending ? "Saving…" : "Save"}</button>
      <p className="text-xs text-gray-500">Marking as Call booked, Booked or Lost stops follow-ups automatically. Booked couples are asked for a review after the wedding.</p>
      {state.ok && <Notice kind="success">{state.ok}</Notice>}
      {state.error && <Notice kind="error">{state.error}</Notice>}
    </form>
  );
}

/** Type a text to the couple; it goes from the business's Nettrack number. */
export function SendTextForm({ enquiryId }: { enquiryId: string }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(sendTextAction, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="enquiryId" value={enquiryId} />
      <label htmlFor="text-body" className="text-sm">Send them a text:</label>
      <textarea id="text-body" name="body" rows={3} maxLength={600} required placeholder="Hi! Thanks for your message…" />
      <button className={buttonClass("primary", "w-full")} disabled={pending}>{pending ? "Sending…" : "Send text"}</button>
      {state.ok && <Notice kind="success">{state.ok}</Notice>}
      {state.error && <Notice kind="error">{state.error}</Notice>}
    </form>
  );
}
