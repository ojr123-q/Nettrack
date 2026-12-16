/**
 * A client's admin page: their setup details (form embed code, forwarding
 * address, login), the pause switch, and their full profile.
 */
import Link from "next/link";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { env } from "@/lib/env";
import { userDb } from "@/lib/supabase/server";
import type { Client } from "@/lib/types";
import { BillingPanel } from "@/components/billing-panel";
import { buttonClass, Card, Notice, Page } from "@/components/ui";
import { payToken } from "@/lib/tokens";
import { togglePauseAction } from "../actions";
import { ClientForm } from "../client-form";

export default async function ClientPage({
  params, searchParams,
}: { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string; paid?: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const { created, paid } = await searchParams;
  const db = await userDb();
  const { data } = await db.from("clients").select("*").eq("id", id).maybeSingle();
  if (!data) notFound();
  const c = data as Client;
  const embed = `<script src="${env.appUrl}/embed.js" data-client="${c.slug}" async></script>`;

  return (
    <Page title={c.business_name} actions={<Link className={buttonClass("secondary")} href={`/pipeline?client=${c.id}`}>Pipeline</Link>}>
      {created && <div className="mb-4"><Notice kind="success">Client created. Send them the setup details below.</Notice></div>}
      {c.automations_paused && (
        <div className="mb-4">
          <Notice kind="error">
            Automations are PAUSED: no emails go out for this client.
            {c.paused_reason === "billing" && " (Paused automatically: their subscription ended or wasn't paid. It switches back on when they pay.)"}
          </Notice>
        </div>
      )}

      <Card className="mb-4 space-y-3">
        <h2 className="text-lg font-bold">Setup details to send the supplier</h2>
        <div>
          <div className="text-sm font-semibold">1. Website enquiry form: paste this one line into their website</div>
          <pre className="mt-1 overflow-x-auto rounded-lg bg-gray-900 p-3 text-xs text-green-200">{embed}</pre>
          <p className="text-xs text-gray-500">
            Or link straight to it: <a className="underline" href={`/f/${c.slug}`} target="_blank">{env.appUrl}/f/{c.slug}</a>
          </p>
        </div>
        <div>
          <div className="text-sm font-semibold">2. Forwarding address for Hitched, Bridebook, Facebook and inbox enquiries</div>
          {env.inboundDomain ? (
            <p className="mt-1 break-all rounded-lg bg-brand-50 p-2 font-mono text-sm">{c.slug}@{env.inboundDomain}</p>
          ) : (
            <Notice kind="warning">Set EMAIL_INBOUND_DOMAIN first (see README → Receiving email).</Notice>
          )}
        </div>
        <div>
          <div className="text-sm font-semibold">3. Their login</div>
          <p className="text-sm">Go to <strong>{env.appUrl}/login</strong> and enter <strong>{c.login_email ?? c.contact_email}</strong>.</p>
        </div>
      </Card>

      <Card className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold">Automations</h2>
          <p className="text-sm text-gray-500">Pause to stop all replies and follow-ups for this client (e.g. unpaid).</p>
        </div>
        <form action={togglePauseAction}>
          <input type="hidden" name="id" value={c.id} />
          <input type="hidden" name="paused" value={c.automations_paused ? "false" : "true"} />
          <button className={buttonClass(c.automations_paused ? "success" : "danger")}>
            {c.automations_paused ? "Resume automations" : "Pause automations"}
          </button>
        </form>
      </Card>

      <div className="mb-4">
        <BillingPanel forAdmin client={c} paid={!!paid} payLink={env.stripeConfigured ? `${env.appUrl}/pay/${payToken(c.id, env.appSecret)}` : undefined} />
      </div>

      <ClientForm client={c} isAdmin />
    </Page>
  );
}
