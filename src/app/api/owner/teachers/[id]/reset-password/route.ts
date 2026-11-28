import { NextResponse } from "next/server";
import { jsonError, requireOwner } from "@/lib/auth/owner";
import { generateTemporaryPassword } from "@/lib/auth/passwords";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Owner-only: issue a new one-time temporary password for a teacher. Passwords are never readable. */
export async function POST(_request: Request, { params }: { params: { id: string } }) {
  const gate = await requireOwner();
  if (!gate.ok) return gate.response;
  const { admin } = gate;
  if (!UUID.test(params.id)) return jsonError("Teacher not found.", 404);

  const { data: target } = await admin.from("profiles").select("id, role").eq("id", params.id).maybeSingle();
  if (!target || target.role !== "teacher") return jsonError("Teacher not found.", 404);

  const temporaryPassword = generateTemporaryPassword();
  const { error } = await admin.auth.admin.updateUserById(target.id, { password: temporaryPassword });
  if (error) return jsonError("Could not reset the password.", 500);

  const { error: flagError } = await admin.from("profiles").update({ must_change_password: true }).eq("id", target.id);
  if (flagError) return jsonError("Password was reset but the change-required flag failed. Reset again.", 500);

  return NextResponse.json({ temporaryPassword });
}
