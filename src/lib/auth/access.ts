import { redirect } from "next/navigation";
import { getRole, isAccountRole, type AccountRole } from "@/config/roles";
import { createClient } from "@/lib/supabase/server";

export interface PortalProfile {
  id: string;
  login_id: string;
  full_name: string;
  email: string;
  role: AccountRole;
  account_status: string;
  must_change_password: boolean;
}

export type PortalAccess =
  | { status: "ok"; profile: PortalProfile }
  | { status: "wrong-role"; profile: PortalProfile }
  | { status: "inactive"; profile: PortalProfile }
  | { status: "must-change-password"; profile: PortalProfile }
  | { status: "no-profile" };

export type AccessResult = PortalAccess | { status: "signed-out" };

/**
 * Core server-side check (no redirects, so route handlers can use it too).
 * - Verifies the session with Supabase Auth (getUser), never cookies/local storage alone.
 * - Reads role, account_status and must_change_password from `profiles`, which users cannot write.
 */
export async function resolvePortalAccess(roleId: AccountRole): Promise<AccessResult> {
  const supabase = createClient();
  if (!supabase) return { status: "signed-out" };

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return { status: "signed-out" };

  const { data, error } = await supabase
    .from("profiles")
    .select("id, login_id, full_name, email, role, account_status, must_change_password")
    .eq("id", user.id)
    .maybeSingle();

  if (error || !data || !isAccountRole(data.role)) return { status: "no-profile" };

  const profile: PortalProfile = {
    id: data.id,
    login_id: data.login_id,
    full_name: data.full_name,
    email: data.email,
    role: data.role,
    account_status: data.account_status,
    must_change_password: Boolean(data.must_change_password),
  };

  if (profile.account_status !== "active") return { status: "inactive", profile };
  if (profile.role !== roleId) return { status: "wrong-role", profile };
  if (profile.must_change_password) return { status: "must-change-password", profile };
  return { status: "ok", profile };
}

/** For pages: signed-out visitors go to the role's login page. */
export async function getPortalAccess(roleId: AccountRole): Promise<PortalAccess> {
  const result = await resolvePortalAccess(roleId);
  if (result.status === "signed-out") return redirect(getRole(roleId).loginHref);
  return result;
}
