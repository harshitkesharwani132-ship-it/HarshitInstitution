import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { resolvePortalAccess, type PortalProfile } from "@/lib/auth/access";
import { jsonError } from "@/lib/auth/owner";
import { createClient } from "@/lib/supabase/server";

export type StaffGate =
  | { ok: true; supabase: SupabaseClient; profile: PortalProfile; isOwner: boolean }
  | { ok: false; response: NextResponse };

/**
 * Gate for staff-only APIs (active teacher OR active owner, password not pending a change).
 * Parents, students, inactive accounts and signed-out callers get 401/403.
 * The returned client is the caller's OWN session client (anon key + JWT), so Row Level Security
 * still applies to every query. The service-role key is never used for batch management.
 */
export async function requireStaff(): Promise<StaffGate> {
  let access = await resolvePortalAccess("teacher");
  if (access.status === "wrong-role" && access.profile.role === "owner") access = await resolvePortalAccess("owner");

  if (access.status === "signed-out") return { ok: false, response: jsonError("Please sign in.", 401) };
  if (access.status !== "ok") return { ok: false, response: jsonError("You don't have access to this action.", 403) };

  const supabase = createClient();
  if (!supabase) return { ok: false, response: jsonError("Server is not configured for this action.", 503) };
  return { ok: true, supabase, profile: access.profile, isOwner: access.profile.role === "owner" };
}
