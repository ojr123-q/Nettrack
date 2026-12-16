/**
 * Where the Approve / Edit / Don't send buttons in the supplier's email land.
 * The buttons open this page rather than acting instantly, because some email
 * apps "pre-open" links to scan them, which could otherwise send by accident.
 */
import { FLAG_LABELS, type Flag } from "@/lib/ai/guardrails";
import { env } from "@/lib/env";
import { adminDb } from "@/lib/supabase/admin";
import { verifyToken } from "@/lib/tokens";
import { formatWeddingDate } from "@/lib/types";
import { Card, Notice } from "@/components/ui";
import { LinkApproval } from "./forms";

export default async function ApprovalLinkPage({ params, searchParams }: {
  params: Promise<{ token: string }>; searchParams: Promise<{ do?: string }>;
}) {
  const { token } = await params;
  const { do: intent } = await searchParams;
  const payload = verifyToken(token, env.appSecret);
  const shell = (children: React.ReactNode) => (
    <main className="mx-auto w-full max-w-lg space-y-4 px-4 py-6">
      <div className="text-lg font-bold text-brand-700">Nettrack</div>
      {children}
    </main>
  );
  if (!payload || payload.t !== "approve") {
    return shell(<Notice kind="error">This link has expired (they last 72 hours). You can still approve from your dashboard.</Notice>);
  }
  const db = adminDb();
  const { data: m } = await db.from("messages").select("*").eq("id", payload.m).maybeSingle();
  if (!m) return shell(<Notice kind="error">This message no longer exists.</Notice>);
  const { data: e } = await db.from("enquiries").select("couple_name, wedding_date, venue, message").eq("id", m.enquiry_id).single();

  if (m.status !== "pending_approval") {
    const what = m.status === "sent" ? "has already been sent" : m.status === "rejected" ? "was not sent" : m.status === "cancelled" ? "was cancelled (e.g. the couple replied)" : "is already being sent";
    return shell(<Notice kind="info">This message {what}. Nothing else to do.</Notice>);
  }
  return shell(
    <>
      <h1 className="text-2xl font-bold">{m.kind === "initial_reply" ? "Reply" : "Follow-up"} to {e?.couple_name ?? "a couple"}</h1>
      <Card className="text-sm">
        <div>{formatWeddingDate(e?.wedding_date)}{e?.venue ? ` · ${e.venue}` : ""}</div>
        {e?.message && <p className="mt-2 italic text-gray-600">&quot;{e.message.slice(0, 500)}&quot;</p>}
      </Card>
      {m.ai_flags?.length > 0 && <Notice kind="warning">⚠ Please check: {m.ai_flags.map((f: string) => FLAG_LABELS[f as Flag] ?? f).join("; ")}</Notice>}
      <LinkApproval token={token} body={m.body ?? ""} intent={intent} />
    </>,
  );
}
