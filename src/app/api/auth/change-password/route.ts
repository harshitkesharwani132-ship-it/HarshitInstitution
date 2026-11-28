import { NextResponse } from "next/server";
import { isAccountRole, dashboardHref } from "@/config/roles";
import { jsonError, readJson } from "@/lib/auth/owner";
import { passwordProblem } from "@/lib/auth/passwords";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/** Signed-in user sets a new password (forced change after a temporary password, or after an email reset link). */
export async function POST(request: Request) {
  const body = await readJson(request);
  const password = body?.password;
  const problem = passwordProblem(password);
  if (problem) return jsonError(problem, 400);

  const supabase = createClient();
  const admin = createAdminClient();
  if (!supabase || !admin) return jsonError("Password change is not available yet.", 503);

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return jsonError("Your session has expired. Please sign in again.", 401);

  const { error } = await supabase.auth.updateUser({ password: password as string });
  if (error) {
    if (error.code === "same_password") return jsonError("Choose a password different from your current one.", 400);
    if (error.code === "weak_password") return jsonError("That password is too weak. Try a longer or less common one.", 400);
    return jsonError("We couldn't update your password. Please try again.", 400);
  }

  // The flag can only be cleared server-side; users cannot write to profiles.
  const { data: profile } = await admin
    .from("profiles")
    .update({ must_change_password: false })
    .eq("id", user.id)
    .select("role")
    .maybeSingle();

  return NextResponse.json({
    ok: true,
    redirectTo: profile && isAccountRole(profile.role) ? dashboardHref(profile.role) : "/",
  });
}
