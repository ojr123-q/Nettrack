/**
 * Who is looking at the page?
 *  - getViewer(): the logged-in person (or null), whether they're the admin,
 *    and which supplier(s) they belong to.
 *  - requireViewer() / requireAdmin(): use at the top of a page or action;
 *    they send people to the login page (or refuse) if not allowed.
 */
import "server-only";
import { redirect } from "next/navigation";
import { cache } from "react";
import { env } from "./env";
import { adminDb } from "./supabase/admin";
import { userDb } from "./supabase/server";

export type Viewer = { userId: string; email: string; isAdmin: boolean; clientIds: string[] };

export const getViewer = cache(async (): Promise<Viewer | null> => {
  const db = await userDb();
  const { data } = await db.auth.getUser();
  const user = data.user;
  if (!user?.email) return null;
  // These two reads go through Row Level Security: people can only see their own rows.
  const [{ data: admin }, { data: memberships }] = await Promise.all([
    db.from("admin_users").select("user_id").eq("user_id", user.id).maybeSingle(),
    db.from("client_users").select("client_id").eq("user_id", user.id),
  ]);
  return {
    userId: user.id,
    email: user.email.toLowerCase(),
    isAdmin: !!admin,
    clientIds: (memberships ?? []).map((m) => m.client_id as string),
  };
});

export async function requireViewer(): Promise<Viewer> {
  const v = await getViewer();
  if (!v) redirect("/login");
  return v;
}

export async function requireAdmin(): Promise<Viewer> {
  const v = await requireViewer();
  if (!v.isAdmin) redirect("/dashboard");
  return v;
}

/** A short label for the audit log, e.g. "admin:oliver@..." */
export function actorLabel(v: Viewer): string {
  return `${v.isAdmin ? "admin" : "supplier"}:${v.email}`;
}

/** Is this email allowed to log in? (the admin, or a supplier we've onboarded) */
export async function isKnownEmail(email: string): Promise<boolean> {
  const e = email.toLowerCase();
  if (e === env.adminEmail) return true;
  const db = adminDb();
  const [a, b] = await Promise.all([
    db.from("clients").select("id").eq("login_email", e).limit(1),
    db.from("clients").select("id").eq("contact_email", e).limit(1),
  ]);
  return (a.data ?? []).length + (b.data ?? []).length > 0;
}

/**
 * Run straight after someone logs in: make the admin an admin, and link a
 * supplier's login to their business (matched by login email, or contact
 * email if no separate login email was given).
 */
export async function syncMembership(userId: string, email: string) {
  const db = adminDb();
  const e = email.toLowerCase();
  if (e === env.adminEmail) {
    await db.from("admin_users").upsert({ user_id: userId }, { onConflict: "user_id" });
  }
  const { data: clients } = await db
    .from("clients").select("id, login_email, contact_email");
  const mine = (clients ?? []).filter((c) =>
    c.login_email ? c.login_email.toLowerCase() === e : c.contact_email.toLowerCase() === e,
  );
  if (mine.length) {
    await db.from("client_users").upsert(
      mine.map((c) => ({ client_id: c.id, user_id: userId })),
      { onConflict: "client_id,user_id" },
    );
  }
}
