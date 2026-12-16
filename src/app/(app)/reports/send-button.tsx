"use client";
import { useActionState } from "react";
import { buttonClass, Notice } from "@/components/ui";
import { sendReportAction, type SendState } from "./actions";

export function SendReportButton({ clientId, month, label }: { clientId: string; month: string; label: string }) {
  const [state, action, pending] = useActionState<SendState, FormData>(sendReportAction, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="clientId" value={clientId} />
      <input type="hidden" name="month" value={month} />
      <button className={buttonClass("secondary", "w-full")} disabled={pending}>{pending ? "Sending…" : label}</button>
      {state.ok && <Notice kind="success">{state.ok}</Notice>}
      {state.error && <Notice kind="error">{state.error}</Notice>}
    </form>
  );
}
