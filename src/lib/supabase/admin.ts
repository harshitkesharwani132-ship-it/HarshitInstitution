import "server-only";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { getSupabaseEnv } from "./env";

/**
 * Privileged client using the service-role key. SERVER ONLY (route handlers / server components).
 * The key is read from a non-NEXT_PUBLIC variable, so it is never bundled for the browser.
 * Never return query results from this client to the browser without filtering them.
 */
export function createAdminClient() {
  const env = getSupabaseEnv();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!env || !serviceKey) return null;
  return createSupabaseClient(env.url, serviceKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
