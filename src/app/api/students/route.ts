import { NextResponse } from "next/server";
import { createAccount, removeFreshAccount, setAccountActive } from "@/lib/accounts/create";
import { jsonError, readJson } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { attachParent, precheckParent } from "@/lib/students/parents";
import { canLinkParents } from "@/lib/students/permissions";
import type { Credential } from "@/lib/students/types";
import { validateNewStudent } from "@/lib/students/validation";

/**
 * Staff: register a student (record + optional login), optionally link a parent (existing or new) and enrol in batches.
 * Reads and the student / enrolment / link writes run as the CALLER (RLS applies). The service-role client is used only
 * to create Auth users and their profiles rows, which no browser user can write by design.
 */
export async function POST(request: Request) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  const { supabase } = gate;

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request.", 400);
  const parsed = validateNewStudent(body);
  if (!parsed.ok) return jsonError(parsed.error, 400);
  const input = parsed.value;

  const admin = createAdminClient();
  if (!admin && (input.createLogin || input.parent.mode === "new")) return jsonError("Server is not configured for account creation.", 503);
  if (input.parent.mode !== "none" && !canLinkParents(gate.isOwner)) {
    return jsonError("Only the owner can link parent accounts. Save the student without a parent and ask the owner to link one.", 403);
  }

  // ---- Everything that can be rejected is checked BEFORE anything is created ----
  const parentCheck = await precheckParent(supabase, input.parent);
  if (!parentCheck.ok) {
    return NextResponse.json({ error: parentCheck.error, code: parentCheck.code, candidates: parentCheck.candidates }, { status: parentCheck.status });
  }
  if (input.batchIds.length > 0) {
    const { data: batches, error } = await supabase.from("batches").select("id, status").in("id", input.batchIds);
    if (error) return jsonError("Could not verify the chosen batches.", 500);
    if ((batches ?? []).length !== input.batchIds.length || (batches ?? []).some((b) => b.status !== "active")) {
      return jsonError("Choose existing, active batches only.", 400);
    }
  }

  const credentials: Credential[] = [];
  const warnings: string[] = [];

  // ---- 1. Student login (login ID = student ID) ----
  let profileId: string | null = null;
  if (input.createLogin && admin) {
    const account = await createAccount(admin, { loginId: input.studentCode, fullName: input.fullName, role: "student" });
    if (!account.ok) return jsonError(account.error, account.status);
    profileId = account.userId;
    credentials.push({ role: "student", loginId: input.studentCode, fullName: input.fullName, temporaryPassword: account.temporaryPassword });
  }

  // ---- 2. Student record (RLS: staff insert; trigger checks profile_id is a student profile) ----
  const { data: student, error: studentError } = await supabase
    .from("students")
    .insert({ student_code: input.studentCode, full_name: input.fullName, class_grade: input.classGrade, status: input.status, profile_id: profileId })
    .select("id, student_code")
    .single();
  if (studentError || !student) {
    if (profileId && admin) await removeFreshAccount(admin, profileId);
    if (studentError?.code === "23505") return jsonError("That student ID is already in use. Choose a different one.", 409);
    if (studentError?.code === "42501") return jsonError("You don't have access to this action.", 403);
    return jsonError("Could not save the student.", 500);
  }
  if (profileId && admin && input.status !== "active") await setAccountActive(admin, profileId, false);

  // ---- 3. Parent (account if new, then link under RLS) ----
  if (input.parent.mode !== "none") {
    const attached = await attachParent({ supabase, admin }, student.id, input.parent);
    if (attached.credential) credentials.push(attached.credential);
    if (!attached.ok) warnings.push(`Student saved, but the parent link failed: ${attached.error}`);
  }

  // ---- 4. Batch enrolments (RLS: staff insert; unique index blocks duplicate active enrolment) ----
  for (const batchId of input.batchIds) {
    const { error } = await supabase.from("batch_students").insert({ batch_id: batchId, student_id: student.id });
    if (error) warnings.push(error.code === "23505" ? "A batch enrolment already existed and was skipped." : "One batch enrolment could not be saved. Add it from the student's details.");
  }

  return NextResponse.json({ student, credentials, warnings }, { status: 201 });
}
