import { NextResponse } from "next/server";
import { jsonError } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { nextSequentialId } from "@/lib/students/validation";

/** Staff: suggest the next unused student (STU-0001) or parent (PAR-0001) ID. The database unique constraints still decide. */
export async function GET(request: Request) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  const kind = new URL(request.url).searchParams.get("kind") === "parent" ? "parent" : "student";
  const prefix = kind === "parent" ? "PAR" : "STU";

  const [students, accounts] = await Promise.all([
    gate.supabase.from("students").select("student_code").limit(20000),
    gate.supabase.from("staff_login_directory").select("login_id").limit(20000),
  ]);
  if (students.error || accounts.error) return jsonError("Could not suggest an ID. Enter one manually.", 500);

  const existing = [...(students.data ?? []).map((r) => String(r.student_code)), ...(accounts.data ?? []).map((r) => String(r.login_id))];
  return NextResponse.json({ id: nextSequentialId(prefix, existing) });
}
