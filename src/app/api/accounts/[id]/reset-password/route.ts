import { NextResponse } from "next/server";
import { jsonError } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { generateTemporaryPassword } from "@/lib/auth/passwords";
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID } from "@/lib/students/validation";

/**
 * Staff: issue a new one-time temporary password for a STUDENT or PARENT login. The current password is never readable;
 * the old one simply stops working and the user must choose a new one at next sign in. Teacher and owner accounts are out of scope.
 */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  if (!UUID.test(params.id)) return jsonError("Account not found.", 404);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return jsonError("Invalid request.", 400);
  const admin = createAdminClient();
  if (!admin) return jsonError("Server is not configured for this action.", 503);

  const { data: target } = await admin.from("profiles").select("id, role, login_id, full_name, account_status").eq("id", params.id).maybeSingle();
  // One generic answer for "no such account" and "not a student/parent account".
  if (!target || (target.role !== "student" && target.role !== "parent")) return jsonError("Account not found.", 404);
  if (target.account_status !== "active") return jsonError("Activate the account before resetting its password.", 400);

  const temporaryPassword = generateTemporaryPassword();
  const { error } = await admin.auth.admin.updateUserById(target.id, { password: temporaryPassword });
  if (error) return jsonError("Could not reset the password.", 500);
  const { error: flagError } = await admin.from("profiles").update({ must_change_password: true }).eq("id", target.id);
  if (flagError) return jsonError("Password was reset but the change-required flag failed. Reset again.", 500);

  return NextResponse.json({ credential: { role: target.role, loginId: target.login_id, fullName: target.full_name, temporaryPassword } });
}
