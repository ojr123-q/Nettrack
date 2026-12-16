/**
 * The database client for a logged-in person. It acts AS that person, so
 * Row Level Security applies: a supplier only ever gets their own rows.
 * Use this for anything a person does in the dashboard.
 */
import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { env } from "../env";

export async function userDb() {
  const cookieStore = await cookies();
  return createServerClient(env.supabaseUrl, env.supabaseAnonKey, {
    cookies: {
      getAll: () => cookieStore.getAll(),
      setAll: (list) => {
        try {
          list.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a page render (cookies are read-only there). The proxy refreshes them instead.
        }
      },
    },
  });
}
