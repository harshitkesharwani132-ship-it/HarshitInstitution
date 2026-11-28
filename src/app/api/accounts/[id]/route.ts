import { NextResponse } from "next/server";
import { setAccountActive } from "@/lib/accounts/create";
import { jsonError, readJson } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID } from "@/lib/students/validation";

/** Staff: activate / deactivate a PARENT account (students are changed via their student record). Teachers/owner are never touched here. */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  if (!UUID.test(params.id)) return jsonError("Account not found.", 404);
  const body = await readJson(request);
  if (body?.accountStatus !== "active" && body?.accountStatus !== "inactive") return jsonError("Invalid status.", 400);
  const admin = createAdminClient();
  if (!admin) return jsonError("Server is not configured for this action.", 503);

  const { data: target } = await admin.from("profiles").select("id, role").eq("id", params.id).maybeSingle();
  if (!target || target.role !== "parent") return jsonError("Account not found.", 404);
  if (!(await setAccountActive(admin, target.id, body.accountStatus === "active"))) return jsonError("Could not update the account.", 500);
  return NextResponse.json({ ok: true });
}
