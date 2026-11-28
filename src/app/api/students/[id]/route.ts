import { NextResponse } from "next/server";
import { setAccountActive } from "@/lib/accounts/create";
import { jsonError, readJson } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { UUID, validateStudentEdit } from "@/lib/students/validation";

/**
 * Staff: edit name / class / status. Deactivating (or graduating) a student also deactivates their login;
 * reactivating restores it. Attendance and enrolment history are never touched. The student ID is not editable.
 */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  if (!UUID.test(params.id)) return jsonError("Student not found.", 404);

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request.", 400);
  const parsed = validateStudentEdit(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);
  const changes = parsed.value;
  const { supabase } = gate;

  const { data: current } = await supabase.from("students").select("id, profile_id, status, full_name").eq("id", params.id).maybeSingle();
  if (!current) return jsonError("Student not found.", 404);

  const needsAccountSync = Boolean(current.profile_id) && (changes.status !== undefined || changes.full_name !== undefined);
  const admin = needsAccountSync ? createAdminClient() : null;
  if (needsAccountSync && !admin) return jsonError("Server is not configured for this action.", 503);

  const { data, error } = await supabase.from("students").update(changes).eq("id", params.id).select("id");
  if (error) return jsonError("Could not save changes.", 500);
  if (!data || data.length === 0) return jsonError("Student not found.", 404);

  if (admin && current.profile_id) {
    if (changes.status !== undefined && (changes.status === "active") !== (current.status === "active")) {
      const ok = await setAccountActive(admin, current.profile_id, changes.status === "active");
      if (!ok) {
        await supabase.from("students").update({ status: current.status }).eq("id", params.id); // keep record and login in step
        return jsonError("Could not update the student's login. No status change was saved.", 500);
      }
    }
    if (changes.full_name !== undefined) await admin.from("profiles").update({ full_name: changes.full_name }).eq("id", current.profile_id);
  }
  return NextResponse.json({ ok: true });
}
