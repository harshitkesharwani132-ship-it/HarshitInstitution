import { NextResponse } from "next/server";
import { dashboardHref, isAccountRole } from "@/config/roles";
import { DUMMY_EMAIL, loginIdKey } from "@/lib/auth/login-id";
import { jsonError, readJson } from "@/lib/auth/owner";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

const GENERIC = "Incorrect ID or password.";

/**
 * ID + password sign in.
 * 1. Look up the private Auth email for the ID with the service-role client (server only).
 * 2. Sign in with Supabase Auth using the user's own SSR client, which sets the session cookies.
 * 3. Verify role / status from the trusted profile; otherwise sign out again.
 * The mapped email is never returned to the browser.
 */
export async function POST(request: Request) {
  const body = await readJson(request);
  const loginId = typeof body?.loginId === "string" ? body.loginId.trim() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  const portal = body?.role;

  if (!loginId || !password || loginId.length > 64 || password.length > 200 || !isAccountRole(portal)) {
    return jsonError(GENERIC, 400);
  }

  const admin = createAdminClient();
  const supabase = createClient();
  if (!admin || !supabase) return jsonError("Sign in is not available yet because the portal is not fully set up.", 503);

  const { data: row } = await admin
    .from("profiles")
    .select("email")
    .eq("login_id_key", loginIdKey(loginId))
    .maybeSingle();

  // Unknown IDs still perform a sign-in attempt so response time doesn't reveal which IDs exist.
  const { data, error } = await supabase.auth.signInWithPassword({ email: row?.email ?? DUMMY_EMAIL, password });

  if (error || !data.user || !row) {
    if (error?.status === 429) return jsonError("Too many attempts. Please wait a few minutes and try again.", 429);
    return jsonError(GENERIC, 401);
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, account_status, must_change_password")
    .eq("id", data.user.id)
    .maybeSingle();

  let problem: string | null = null;
  if (!profile || !isAccountRole(profile.role)) problem = "This account isn't set up for the portal. Please contact the institute.";
  else if (profile.account_status !== "active") problem = "This account is not active. Please contact the institute.";
  else if (profile.role !== portal) problem = "This ID can't sign in here. Please use the correct portal.";

  if (problem || !profile) {
    await supabase.auth.signOut();
    return jsonError(problem ?? GENERIC, 403);
  }

  return NextResponse.json({
    ok: true,
    redirectTo: profile.must_change_password ? "/change-password" : dashboardHref(profile.role),
  });
}
