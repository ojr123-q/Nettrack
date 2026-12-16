/**
 * Choose a plan (Starter / Pro) and how to pay (monthly / annual).
 * A plain form, so it works without JavaScript; `action` sends them to Stripe.
 */
import { annualPence, PLANS, type PlanId } from "@/lib/plans";
import { formatPounds } from "@/lib/types";
import { buttonClass } from "./ui";

export function PlanPicker({ action, hidden = {}, current }: {
  action: (form: FormData) => Promise<void>;
  hidden?: Record<string, string>;
  current?: PlanId;
}) {
  return (
    <form action={action} className="space-y-4">
      {Object.entries(hidden).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      <div className="grid gap-3 md:grid-cols-2">
        {Object.values(PLANS).map((p) => (
          <label key={p.id} className="block cursor-pointer rounded-2xl border-2 border-gray-200 p-4 font-normal has-[:checked]:border-brand-600 has-[:checked]:bg-brand-50">
            <div className="flex items-center justify-between gap-2">
              <span className="text-lg font-bold">{p.name}</span>
              <input type="radio" name="plan" value={p.id} defaultChecked={(current ?? "starter") === p.id} className="h-5 w-5" />
            </div>
            <div className="mt-1 text-2xl font-bold">{formatPounds(p.monthlyPence)}<span className="text-sm font-normal text-gray-500"> / month</span></div>
            <div className="text-sm text-gray-500">or {formatPounds(annualPence(p.id))} a year (2 months free)</div>
            <ul className="mt-3 space-y-1 text-sm">
              {p.features.map((f) => <li key={f}>✓ {f}</li>)}
            </ul>
          </label>
        ))}
      </div>
      <fieldset className="flex flex-wrap gap-4">
        <legend className="mb-1 font-semibold">Pay</legend>
        <label className="flex items-center gap-2 font-normal"><input type="radio" name="interval" value="month" defaultChecked className="h-5 w-5" /> Monthly</label>
        <label className="flex items-center gap-2 font-normal"><input type="radio" name="interval" value="year" className="h-5 w-5" /> Annually (2 months free)</label>
      </fieldset>
      <button className={buttonClass("primary", "w-full")}>Continue to secure payment</button>
      <p className="text-center text-xs text-gray-500">Payments are handled by Stripe. We never see or store your card details. Cancel any time.</p>
    </form>
  );
}
