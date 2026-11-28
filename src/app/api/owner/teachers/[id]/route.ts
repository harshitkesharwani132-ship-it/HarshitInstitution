import { NextResponse } from "next/server";
import { isValidLoginId } from "@/lib/auth/login-id";
import { jsonError, readJson, requireOwner } from "@/lib/auth/owner";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Owner-only: edit a TEACHER's ID, name, email or active status. Other roles are never touched here. */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const gate = await requireOwner();
  if (!gate.ok) return gate.response;
  const { admin } = gate;
  if (!UUID.test(params.id)) return jsonError("Teacher not found.", 404);

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request.", 400);

  const { data: target } = await admin
    .from("profiles")
    .select("id, login_id, full_name, email, role, account_status")
    .eq("id", params.id)
    .maybeSingle();
  if (!target || target.role !== "teacher") return jsonError("Teacher not found.", 404);

  const update: Record<string, string> = {};
  if (body.loginId !== undefined) {
    if (!isValidLoginId(body.loginId)) return jsonError("Teacher ID must be 3-32 characters: letters, numbers, dot, dash or underscore.", 400);
    update.login_id = body.loginId;
  }
  if (body.fullName !== undefined) {
    if (typeof body.fullName !== "string" || !body.fullName.trim() || body.fullName.length > 120) return jsonError("Enter the teacher's full name.", 400);
    update.full_name = body.fullName.trim();
  }
  if (typeof body.email === "string" && body.email.trim() !== "") {
    if (typeof body.email !== "string" || !EMAIL.test(body.email.trim())) return jsonError("Enter a valid email address.", 400);
    update.email = body.email.trim();
  }
  if (body.accountStatus !== undefined) {
    if (body.accountStatus !== "active" && body.accountStatus !== "inactive") return jsonError("Invalid status.", 400);
    update.account_status = body.accountStatus;
  }
  if (Object.keys(update).length === 0) return jsonError("Nothing to change.", 400);

  const { data: profile, error } = await admin
    .from("profiles")
    .update(update)
    .eq("id", target.id)
    .select("id, login_id, full_name, email, account_status, must_change_password, created_at")
    .single();
  if (error || !profile) return jsonError(error?.code === "23505" ? "That ID or email is already in use." : "Could not save changes.", error?.code === "23505" ? 409 : 500);

  // Keep Supabase Auth in step: email, and a ban so deactivated accounts cannot sign in or refresh a session.
  const authChanges: { email?: string; email_confirm?: boolean; ban_duration?: string } = {};
  if (update.email) {
    authChanges.email = update.email;
    authChanges.email_confirm = true;
  }
  if (update.account_status) authChanges.ban_duration = update.account_status === "inactive" ? "876000h" : "none";

  if (Object.keys(authChanges).length > 0) {
    const { error: authError } = await admin.auth.admin.updateUserById(target.id, authChanges);
    if (authError) {
      await admin
        .from("profiles")
        .update({ login_id: target.login_id, full_name: target.full_name, email: target.email, account_status: target.account_status })
        .eq("id", target.id); // best-effort revert so profile and login don't disagree
      return jsonError("Could not update the login account. No changes were saved.", 500);
    }
  }

  return NextResponse.json({ teacher: profile });
}
