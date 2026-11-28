import { NextResponse } from "next/server";
import { createAccount, removeFreshAccount } from "@/lib/accounts/create";
import { jsonError } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID } from "@/lib/students/validation";

/** Staff: create the login for a student record that has none yet. Login ID = student ID; temporary password shown once. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  if (!UUID.test(params.id)) return jsonError("Student not found.", 404);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return jsonError("Invalid request.", 400);

  const admin = createAdminClient();
  if (!admin) return jsonError("Server is not configured for account creation.", 503);

  const { data: student } = await gate.supabase.from("students").select("id, student_code, full_name, profile_id, status").eq("id", params.id).maybeSingle();
  if (!student) return jsonError("Student not found.", 404);
  if (student.profile_id) return jsonError("This student already has a login.", 409);
  if (student.status !== "active") return jsonError("Activate the student before creating a login.", 400);

  const account = await createAccount(admin, { loginId: student.student_code, fullName: student.full_name, role: "student" });
  if (!account.ok) return jsonError(account.error, account.status);

  // Linking an existing student row to a login is a service-role step by design (students_guard blocks end-user changes).
  const { data: linked, error } = await admin.from("students").update({ profile_id: account.userId }).eq("id", student.id).is("profile_id", null).select("id");
  if (error || !linked || linked.length === 0) {
    await removeFreshAccount(admin, account.userId);
    return jsonError("Could not attach the login to the student.", 500);
  }
  return NextResponse.json({ credential: { role: "student", loginId: student.student_code, fullName: student.full_name, temporaryPassword: account.temporaryPassword } }, { status: 201 });
}
