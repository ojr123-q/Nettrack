"use client";
import { useActionState } from "react";
import { buttonClass, Notice } from "@/components/ui";
import { approveByLink, rejectByLink, type LinkState } from "./actions";

export function LinkApproval({ token, body, intent }: { token: string; body: string; intent?: string }) {
  const [a, approve, approving] = useActionState<LinkState, FormData>(approveByLink.bind(null, token), {});
  const [r, reject, rejecting] = useActionState<LinkState, FormData>(rejectByLink.bind(null, token), {});
  const done = a.ok ?? r.ok;
  if (done) return <Notice kind="success"><span className="text-base">{done}</span></Notice>;
  const busy = approving || rejecting;
  return (
    <div className="space-y-3">
      {intent !== "reject" && (
        <form action={approve} className="space-y-3">
          <label htmlFor="body">{intent === "approve" ? "Ready to send. Change anything you like first:" : "Edit the reply, then send:"}</label>
          <textarea id="body" name="body" rows={12} defaultValue={body} />
          <button className={buttonClass("success", "w-full text-lg")} disabled={busy}>{approving ? "Sending…" : "✓ Send it"}</button>
        </form>
      )}
      <form action={reject}>
        <button className={buttonClass(intent === "reject" ? "danger" : "secondary", "w-full")} disabled={busy}>
          {rejecting ? "…" : intent === "reject" ? "✕ Yes, don't send this" : "✕ Don't send"}
        </button>
      </form>
      {(a.error || r.error) && <Notice kind="error">{a.error ?? r.error}</Notice>}
    </div>
  );
}
