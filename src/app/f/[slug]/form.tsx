"use client";
/** The couple-facing enquiry form. Also shown inside suppliers' websites. */
import { useActionState, useEffect, useRef } from "react";
import type { PublicResult } from "@/lib/public-enquiry";
import { submitFormAction } from "./actions";

export function EnquiryForm({ slug, businessName, loadedAt }: { slug: string; businessName: string; loadedAt: number }) {
  const [state, action, pending] = useActionState<PublicResult | null, FormData>(submitFormAction.bind(null, slug), null);
  const ref = useRef<HTMLDivElement>(null);

  // Tell the supplier's website how tall the form is, so the frame fits it exactly.
  useEffect(() => {
    if (!ref.current || window.parent === window) return;
    const send = () => window.parent.postMessage({ nettrackHeight: document.body.scrollHeight }, "*");
    const ro = new ResizeObserver(send);
    ro.observe(ref.current);
    send();
    return () => ro.disconnect();
  }, [state]);

  if (state?.ok) {
    return (
      <div ref={ref} className="rounded-2xl bg-white p-6 text-center shadow-sm">
        <div className="mb-2 text-4xl">💌</div>
        <h2 className="text-xl font-bold">Thank you!</h2>
        <p className="text-gray-600">Your enquiry has been sent to {businessName}. Keep an eye on your inbox (and spam folder) for a reply very soon.</p>
      </div>
    );
  }

  return (
    <div ref={ref}>
      <form action={action} className="space-y-3 rounded-2xl bg-white p-4 shadow-sm">
        <input type="hidden" name="t" value={loadedAt} />
        {/* Honeypot: hidden from people, robots fill it in */}
        <div aria-hidden="true" className="absolute left-[-9999px]">
          <label>Leave this empty<input name="website_url" tabIndex={-1} autoComplete="off" /></label>
        </div>
        <div><label htmlFor="couple_name">Your names *</label><input id="couple_name" name="couple_name" required placeholder="Amy & Ben" autoComplete="name" /></div>
        <div><label htmlFor="email">Email *</label><input id="email" name="email" type="email" required autoComplete="email" /></div>
        <div><label htmlFor="phone">Phone</label><input id="phone" name="phone" type="tel" autoComplete="tel" /></div>
        <div className="grid grid-cols-2 gap-3">
          <div><label htmlFor="wedding_date">Wedding date</label><input id="wedding_date" name="wedding_date" type="date" /></div>
          <div><label htmlFor="guest_count">Guests</label><input id="guest_count" name="guest_count" inputMode="numeric" /></div>
        </div>
        <div><label htmlFor="venue">Venue</label><input id="venue" name="venue" /></div>
        <div><label htmlFor="budget">Budget</label><input id="budget" name="budget" placeholder="e.g. £800–£1,000" /></div>
        <div><label htmlFor="message">Tell us about your day</label><textarea id="message" name="message" rows={4} /></div>
        {state && !state.ok && <p className="rounded-lg bg-red-50 p-2 text-sm text-red-700">{state.error}</p>}
        <button disabled={pending} className="min-h-12 w-full rounded-xl bg-brand-600 px-4 py-3 font-semibold text-white disabled:opacity-50">
          {pending ? "Sending…" : "Send enquiry"}
        </button>
        <p className="text-center text-xs text-gray-400">
          Your details go to {businessName} so they can reply to you. <a href="/privacy" target="_blank" className="underline">Privacy</a>
        </p>
      </form>
    </div>
  );
}
