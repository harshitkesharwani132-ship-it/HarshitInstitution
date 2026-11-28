import { NextResponse } from "next/server";
import { jsonError } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { UUID } from "@/lib/batches/validation";
import { dateInInstituteZone } from "@/lib/teacher/format";

/**
 * Staff: end a student's enrolment in a batch. This is NOT a delete: the batch_students row stays with
 * status 'dropped' and an end date, so attendance and history remain. The student record and login are untouched
 * (and no one has DELETE privilege on these tables anyway). The student can be enrolled again later.
 * POST is used (not DELETE) because nothing is deleted.
 */
export async function POST(request: Request, { params }: { params: { id: string; studentId: string } }) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  if (!UUID.test(params.id) || !UUID.test(params.studentId)) return jsonError("Enrolment not found.", 404);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return jsonError("Invalid request.", 400);

  const { data, error } = await gate.supabase
    .from("batch_students")
    .update({ status: "dropped", ended_on: dateInInstituteZone(0) })
    .eq("batch_id", params.id)
    .eq("student_id", params.studentId)
    .eq("status", "active")
    .select("id");

  if (error) return jsonError("Could not remove the student from the batch.", 500);
  if (!data || data.length === 0) return jsonError("That student is not currently enrolled in this batch.", 404);
  return NextResponse.json({ ok: true });
}
