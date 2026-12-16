/**
 * The "service role" database client. It ignores Row Level Security, so it
 * can do anything. ONLY use it in server code for system jobs (sending emails,
 * receiving webhooks, the scheduler). Never import it in browser code.
 */
import "server-only";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { env } from "../env";

let _admin: SupabaseClient | null = null;
export function adminDb(): SupabaseClient {
  _admin ??= createClient(env.supabaseUrl, env.supabaseServiceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  return _admin;
}
