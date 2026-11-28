import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { loginIdKey, makeInternalEmail } from "@/lib/auth/login-id";
import { generateTemporaryPassword } from "@/lib/auth/passwords";

type Admin = SupabaseClient;
export type AccountResult =
  | { ok: true; userId: string; temporaryPassword: string }
  | { ok: false; status: number; error: string };

/**
 * Server-only account creation for student and parent logins (service-role client, called only after requireStaff()).
 * Same approach as the owner's teacher creation: Supabase Auth user + profiles row, one-time temporary password,
 * must_change_password = true. Nothing readable is stored. Rolls back so no orphan login remains.
 */
export async function createAccount(
  admin: Admin,
  input: { loginId: string; fullName: string; role: "student" | "parent"; email?: string | null },
): Promise<AccountResult> {
  const { data: existing } = await admin.from("profiles").select("id").eq("login_id_key", loginIdKey(input.loginId)).maybeSingle();
  if (existing) return { ok: false, status: 409, error: "That ID is already in use. Choose a different one." };

  const email = input.email || makeInternalEmail();
  const temporaryPassword = generateTemporaryPassword();
  const created = await admin.auth.admin.createUser({ email, password: temporaryPassword, email_confirm: true });
  if (created.error || !created.data.user) {
    return { ok: false, status: 400, error: input.email ? "Could not create the login. That email may already be in use." : "Could not create the login. Please try again." };
  }
  const userId = created.data.user.id;

  const { error } = await admin.from("profiles").insert({
    id: userId,
    login_id: input.loginId,
    full_name: input.fullName,
    email,
    role: input.role,
    account_status: "active",
    must_change_password: true,
  });
  if (error) {
    await admin.auth.admin.deleteUser(userId);
    return { ok: false, status: 409, error: error.code === "23505" ? "That ID or email is already in use." : "Could not create the account profile." };
  }
  return { ok: true, userId, temporaryPassword };
}

/** Undo a just-created account that nothing references yet (profiles.id is ON DELETE RESTRICT, so profile first). */
export async function removeFreshAccount(admin: Admin, userId: string): Promise<void> {
  await admin.from("profiles").delete().eq("id", userId);
  await admin.auth.admin.deleteUser(userId);
}

/** Activate / deactivate a login: profile status AND an Auth ban so sessions can't refresh. Reverts if the ban fails. */
export async function setAccountActive(admin: Admin, userId: string, active: boolean): Promise<boolean> {
  const { error } = await admin.from("profiles").update({ account_status: active ? "active" : "inactive" }).eq("id", userId);
  if (error) return false;
  const { error: banError } = await admin.auth.admin.updateUserById(userId, { ban_duration: active ? "none" : "876000h" });
  if (banError) {
    await admin.from("profiles").update({ account_status: active ? "inactive" : "active" }).eq("id", userId);
    return false;
  }
  return true;
}
