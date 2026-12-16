"use server";
/**
 * Sends a login link by email. We always show the same message whether or
 * not the email is known, so nobody can use this to find out who's a client.
 */
import { env } from "@/lib/env";
import { isKnownEmail } from "@/lib/auth";
import { userDb } from "@/lib/supabase/server";

export type LoginState = { message?: string; error?: string };

export async function sendLoginLink(_prev: LoginState, formData: FormData): Promise<LoginState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { error: "Please enter a valid email address." };

  const known = await isKnownEmail(email);
  if (known) {
    const db = await userDb();
    const { error } = await db.auth.signInWithOtp({
      email,
      options: { shouldCreateUser: true, emailRedirectTo: `${env.appUrl}/auth/confirm` },
    });
    if (error) {
      console.error("[login]", error.message);
      return { error: "We couldn't send the email just now. Please wait a minute and try again." };
    }
  }
  return { message: `If ${email} has an account, a login link is on its way. Check your inbox (and spam folder).` };
}
