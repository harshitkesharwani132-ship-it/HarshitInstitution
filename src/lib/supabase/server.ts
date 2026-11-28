import { cookies } from "next/headers";
import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { getSupabaseEnv } from "./env";

/** Server client for Server Components, Route Handlers and Server Actions. Null if not configured. */
export function createClient() {
  const env = getSupabaseEnv();
  if (!env) return null;
  const cookieStore = cookies();

  return createServerClient(env.url, env.anonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet: { name: string; value: string; options: CookieOptions }[]) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => cookieStore.set(name, value, options));
        } catch {
          // Called from a Server Component: cookies can't be written here.
          // The middleware refreshes the session instead.
        }
      },
    },
  });
}
