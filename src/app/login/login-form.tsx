"use client";
import { useActionState } from "react";
import { buttonClass, Notice } from "@/components/ui";
import { sendLoginLink, type LoginState } from "./actions";

export function LoginForm() {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendLoginLink, {});
  return (
    <form action={action} className="space-y-3">
      <label htmlFor="email">Email address</label>
      <input id="email" name="email" type="email" autoComplete="email" required placeholder="you@example.co.uk" />
      <button className={buttonClass("primary", "w-full")} disabled={pending}>
        {pending ? "Sending…" : "Email me a login link"}
      </button>
      {state.message && <Notice kind="success">{state.message}</Notice>}
      {state.error && <Notice kind="error">{state.error}</Notice>}
    </form>
  );
}
