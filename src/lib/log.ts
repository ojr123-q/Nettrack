/**
 * Record keeping.
 *  - audit():    who did what and when (UK GDPR). Never put message text in here.
 *  - logEvent(): errors and warnings, shown on the admin Logs page.
 */
import "server-only";
import { adminDb } from "./supabase/admin";

export async function audit(entry: {
  clientId: string | null;
  enquiryId?: string | null;
  actor: string;
  action: string;
  details?: Record<string, unknown>;
}) {
  const { error } = await adminDb().from("audit_log").insert({
    client_id: entry.clientId,
    enquiry_id: entry.enquiryId ?? null,
    actor: entry.actor,
    action: entry.action,
    details: entry.details ?? {},
  });
  if (error) console.error("[audit] failed to write", error.message);
}

export async function logEvent(
  level: "info" | "warning" | "error",
  source: string,
  message: string,
  details: Record<string, unknown> = {},
  clientId: string | null = null,
) {
  const line = `[${level}] ${source}: ${message}`;
  if (level === "error") console.error(line, details);
  else console.log(line);
  const { error } = await adminDb()
    .from("system_events")
    .insert({ level, source, message, details, client_id: clientId });
  if (error) console.error("[logEvent] failed to write", error.message);
}

/** Turn any thrown thing into a readable sentence. */
export function errorText(e: unknown): string {
  if (e instanceof Error) return e.message;
  return String(e);
}
