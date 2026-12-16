"use client";
/** Small interactive bits of the Ideas page. */
import { useActionState, useState } from "react";
import { buttonClass, Notice } from "@/components/ui";
import { requestIdeasAction, type IdeasState } from "./actions";

export function RequestIdeasButton({ clientId, label, disabled }: { clientId: string; label: string; disabled?: boolean }) {
  const [state, action, pending] = useActionState<IdeasState, FormData>(requestIdeasAction, {});
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="clientId" value={clientId} />
      <button className={buttonClass("primary", "w-full sm:w-auto")} disabled={pending || disabled}>
        {pending ? "Starting…" : label}
      </button>
      {state.ok && <Notice kind="success">{state.ok}</Notice>}
      {state.error && <Notice kind="error">{state.error}</Notice>}
    </form>
  );
}

/** Copy a caption (and its hashtags) to paste into Instagram or TikTok. */
export function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      type="button"
      className={buttonClass("secondary")}
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(text);
          setCopied(true);
          setTimeout(() => setCopied(false), 2000);
        } catch {
          // Some browsers block copying; the caption is on screen to copy by hand.
        }
      }}
    >
      {copied ? "Copied ✓" : "Copy caption"}
    </button>
  );
}
