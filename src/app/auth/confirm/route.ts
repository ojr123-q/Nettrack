/**
 * The login link in the email lands here. We check it with Supabase,
 * link the person to their business (or admin role), then open the dashboard.
 */
import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { syncMembership } from "@/lib/auth";
import { userDb } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash");
  const type = (url.searchParams.get("type") ?? "email") as EmailOtpType;
  const code = url.searchParams.get("code");
  const db = await userDb();

  let ok = false;
  if (tokenHash) {
    // Recommended: works even if the link is opened on a different phone/browser.
    const { error } = await db.auth.verifyOtp({ token_hash: tokenHash, type });
    ok = !error;
  } else if (code) {
    // Default Supabase link: only works in the same browser that asked for it.
    const { error } = await db.auth.exchangeCodeForSession(code);
    ok = !error;
  }
  if (!ok) return NextResponse.redirect(new URL("/login?expired=1", request.url));

  const { data } = await db.auth.getUser();
  if (data.user?.email) await syncMembership(data.user.id, data.user.email);
  return NextResponse.redirect(new URL("/dashboard", request.url));
}
