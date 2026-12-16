/**
 * Small reusable building blocks so every page looks consistent.
 * Mobile-first: everything stacks on phones and spreads out on bigger screens.
 */
import Link from "next/link";
import { STATUSES, type EnquiryStatus } from "@/lib/types";

export function Page({ title, children, actions }: { title: string; children: React.ReactNode; actions?: React.ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-5 sm:py-8">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">{title}</h1>
        {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
      </div>
      {children}
    </main>
  );
}

export function Card({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  return <div className={`rounded-2xl border border-gray-200 bg-white p-4 shadow-sm ${className}`}>{children}</div>;
}

const btn = {
  primary: "bg-brand-600 text-white hover:bg-brand-700",
  secondary: "bg-white text-gray-800 border border-gray-300 hover:bg-gray-50",
  danger: "bg-red-600 text-white hover:bg-red-700",
  success: "bg-green-600 text-white hover:bg-green-700",
};
export function buttonClass(kind: keyof typeof btn = "primary", extra = "") {
  return `inline-flex items-center justify-center rounded-xl px-4 py-3 text-base font-semibold min-h-12 disabled:opacity-50 ${btn[kind]} ${extra}`;
}
export function LinkButton({ href, children, kind = "primary" }: { href: string; children: React.ReactNode; kind?: keyof typeof btn }) {
  return <Link href={href} className={buttonClass(kind)}>{children}</Link>;
}

export function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1">
      <label className="block">{label}</label>
      {children}
      {hint && <p className="text-sm text-gray-500">{hint}</p>}
    </div>
  );
}

export function Stat({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <Card>
      <div className="text-sm text-gray-500">{label}</div>
      <div className="mt-1 text-2xl font-bold">{value}</div>
      {sub && <div className="text-xs text-gray-400">{sub}</div>}
    </Card>
  );
}

const statusColours: Record<EnquiryStatus, string> = {
  new: "bg-blue-100 text-blue-800",
  replied: "bg-brand-100 text-brand-700",
  follow_up: "bg-amber-100 text-amber-800",
  call_booked: "bg-cyan-100 text-cyan-800",
  booked: "bg-green-100 text-green-800",
  lost: "bg-gray-200 text-gray-600",
};
export function StatusBadge({ status }: { status: EnquiryStatus }) {
  return <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${statusColours[status]}`}>{STATUSES[status]}</span>;
}

export function Notice({ kind = "info", children }: { kind?: "info" | "warning" | "error" | "success"; children: React.ReactNode }) {
  const colours = {
    info: "bg-brand-50 border-brand-100 text-brand-700",
    warning: "bg-amber-50 border-amber-200 text-amber-900",
    error: "bg-red-50 border-red-200 text-red-800",
    success: "bg-green-50 border-green-200 text-green-800",
  };
  return <div className={`rounded-xl border p-3 text-sm ${colours[kind]}`}>{children}</div>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-xl border border-dashed border-gray-300 p-6 text-center text-gray-500">{children}</p>;
}
