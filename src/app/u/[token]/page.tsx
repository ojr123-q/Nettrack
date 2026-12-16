/** Unsubscribe page linked from every follow-up and review email (PECR). */
import { revalidatePath } from "next/cache";
import { unsubscribe } from "@/lib/engine";
import { env } from "@/lib/env";
import { adminDb } from "@/lib/supabase/admin";
import { verifyToken } from "@/lib/tokens";
import { buttonClass, Notice } from "@/components/ui";

export default async function UnsubscribePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const payload = verifyToken(token, env.appSecret);
  if (!payload || payload.t !== "unsub") {
    return <main className="mx-auto max-w-md px-4 py-10"><Notice kind="error">This unsubscribe link isn&apos;t valid.</Notice></main>;
  }
  const db = adminDb();
  const [{ data: client }, { data: already }] = await Promise.all([
    db.from("clients").select("business_name").eq("id", payload.c).maybeSingle(),
    db.from("suppressions").select("email").eq("client_id", payload.c).eq("email", payload.e).maybeSingle(),
  ]);

  async function confirm() {
    "use server";
    const p = verifyToken(token, env.appSecret);
    if (p && p.t === "unsub") await unsubscribe(p.c, p.e);
    revalidatePath(`/u/${token}`);
  }

  return (
    <main className="mx-auto w-full max-w-md space-y-4 px-4 py-10 text-center">
      <h1 className="text-2xl font-bold">Email preferences</h1>
      {already ? (
        <Notice kind="success">Done. {client?.business_name ?? "This supplier"} won&apos;t send you any more emails through Nettrack.</Notice>
      ) : (
        <form action={confirm} className="space-y-3">
          <p>Stop emails (follow-ups and review requests) from <strong>{client?.business_name ?? "this supplier"}</strong> to {payload.e}?</p>
          <button className={buttonClass("primary", "w-full")}>Yes, unsubscribe me</button>
        </form>
      )}
    </main>
  );
}
