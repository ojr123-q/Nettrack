"use client";
/** The "Book a free demo" form on the landing page. */
import { useActionState, useEffect, useRef } from "react";
import { BUSINESS_TYPES } from "@/lib/types";
import { buttonClass, Notice } from "@/components/ui";
import { demoAction } from "./actions";
import type { DemoResult } from "@/lib/demo";

export function DemoForm() {
  const [state, action, pending] = useActionState<DemoResult | null, FormData>(demoAction, null);
  // Remember when the form appeared (robots submit instantly; people take a few seconds).
  const loaded = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (loaded.current) loaded.current.value = String(Date.now());
  }, []);

  if (state?.ok) {
    return (
      <div className="space-y-3 text-center">
        <Notice kind="success">Thanks! We&apos;ll be in touch within one working day.</Notice>
        {state.bookingUrl && (
          <a href={state.bookingUrl} className={buttonClass("primary", "w-full")} target="_blank" rel="noopener">
            Or pick a time for your demo now
          </a>
        )}
      </div>
    );
  }
  return (
    <form action={action} className="space-y-3 text-left">
      <input ref={loaded} type="hidden" name="t" defaultValue="0" />
      {/* Honeypot: hidden from people, robots fill it in */}
      <div aria-hidden="true" className="absolute left-[-9999px]">
        <label>Website <input name="website_url" tabIndex={-1} autoComplete="off" /></label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div><label htmlFor="d-name">Your name *</label><input id="d-name" name="name" required autoComplete="name" /></div>
        <div><label htmlFor="d-biz">Business name *</label><input id="d-biz" name="business_name" required autoComplete="organization" /></div>
        <div><label htmlFor="d-email">Email *</label><input id="d-email" name="email" type="email" required autoComplete="email" /></div>
        <div><label htmlFor="d-phone">Phone</label><input id="d-phone" name="phone" type="tel" autoComplete="tel" /></div>
      </div>
      <div>
        <label htmlFor="d-type">What do you do?</label>
        <select id="d-type" name="business_type" defaultValue="">
          <option value="">Choose…</option>
          {Object.entries(BUSINESS_TYPES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </div>
      <div><label htmlFor="d-msg">Anything you&apos;d like us to know?</label><textarea id="d-msg" name="message" rows={3} placeholder="e.g. how many enquiries you get a month, where they come from" /></div>
      {state && !state.ok && <Notice kind="error">{state.error}</Notice>}
      <button className={buttonClass("primary", "w-full")} disabled={pending}>{pending ? "Sending…" : "Book my free demo"}</button>
      <p className="text-center text-xs text-gray-500">We&apos;ll only use your details to arrange the demo. See our <a href="/privacy" className="underline">privacy notice</a>.</p>
    </form>
  );
}
