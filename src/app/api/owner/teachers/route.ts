import { NextResponse } from "next/server";
import { isValidLoginId, makeInternalEmail } from "@/lib/auth/login-id";
import { jsonError, readJson, requireOwner } from "@/lib/auth/owner";
import { generateTemporaryPassword } from "@/lib/auth/passwords";

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** Owner-only: create a teacher account with a one-time temporary password. */
export async function POST(request: Request) {
  const gate = await requireOwner();
  if (!gate.ok) return gate.response;
  const { admin } = gate;

  const body = await readJson(request);
  const loginId = typeof body?.loginId === "string" ? body.loginId.trim() : "";
  const fullName = typeof body?.fullName === "string" ? body.fullName.trim() : "";
  const emailInput = typeof body?.email === "string" ? body.email.trim() : "";

  if (!isValidLoginId(loginId)) return jsonError("Teacher ID must be 3-32 characters: letters, numbers, dot, dash or underscore.", 400);
  if (!fullName || fullName.length > 120) return jsonError("Enter the teacher's full name.", 400);
  if (emailInput && !EMAIL.test(emailInput)) return jsonError("Enter a valid email address or leave it empty.", 400);

  const { data: existing } = await admin.from("profiles").select("id").eq("login_id_key", loginId.toLowerCase()).maybeSingle();
  if (existing) return jsonError("That ID is already in use.", 409);

  const email = emailInput || makeInternalEmail();
  const temporaryPassword = generateTemporaryPassword();

  const created = await admin.auth.admin.createUser({ email, password: temporaryPassword, email_confirm: true });
  if (created.error || !created.data.user) {
    return jsonError(
      emailInput ? "Could not create the login. That email may already be in use." : "Could not create the login. Please try again or enter a real email.",
      400,
    );
  }
  const userId = created.data.user.id;

  const { data: profile, error: profileError } = await admin
    .from("profiles")
    .insert({ id: userId, login_id: loginId, full_name: fullName, email, role: "teacher", account_status: "active", must_change_password: true })
    .select("id, login_id, full_name, email, account_status, must_change_password, created_at")
    .single();

  if (profileError || !profile) {
    await admin.auth.admin.deleteUser(userId); // roll back so no orphan login remains
    return jsonError(profileError?.code === "23505" ? "That ID or email is already in use." : "Could not create the teacher profile.", 409);
  }

  return NextResponse.json({ teacher: profile, temporaryPassword }, { status: 201 });
}
