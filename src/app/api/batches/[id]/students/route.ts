import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { UUID } from "@/lib/batches/validation";

/** Staff: who is enrolled in this batch now, and which active students could still be added. Under RLS, as the caller. */
export async function GET(_request: Request, { params }: { params: { id: string } }) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  if (!UUID.test(params.id)) return jsonError("Batch not found.", 404);
  const { supabase } = gate;

  const [enrolledRes, studentsRes] = await Promise.all([
    supabase
      .from("batch_students")
      .select("id, student_id, enrolled_on, students(student_code, full_name)")
      .eq("batch_id", params.id)
      .eq("status", "active"),
    supabase.from("students").select("id, student_code, full_name, class_grade").eq("status", "active").order("full_name", { ascending: true }).limit(2000),
  ]);
  if (enrolledRes.error || studentsRes.error) return jsonError("Could not load students.", 500);

  const enrolled = (enrolledRes.data ?? [])
    .map((row) => {
      const s = Array.isArray(row.students) ? row.students[0] : row.students;
      return {
        enrollmentId: row.id as string,
        studentId: row.student_id as string,
        studentCode: (s?.student_code as string | undefined) ?? "",
        fullName: (s?.full_name as string | undefined) ?? "Student",
        enrolledOn: row.enrolled_on as string,
      };
    })
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  const enrolledIds = new Set(enrolled.map((e) => e.studentId));
  const available = (studentsRes.data ?? [])
    .filter((s) => !enrolledIds.has(s.id))
    .map((s) => ({ id: s.id as string, studentCode: s.student_code as string, fullName: s.full_name as string, classGrade: (s.class_grade as string | null) ?? null }));

  return NextResponse.json({ enrolled, available });
}

/** Staff: enrol an existing student record. Never creates accounts. Duplicate active enrolment is blocked by a unique index. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  if (!UUID.test(params.id)) return jsonError("Batch not found.", 404);

  const body = await readJson(request);
  const studentId = body?.studentId;
  if (typeof studentId !== "string" || !UUID.test(studentId)) return jsonError("Choose a student.", 400);
  const { supabase } = gate;

  const [{ data: batch }, { data: student }] = await Promise.all([
    supabase.from("batches").select("id, status").eq("id", params.id).maybeSingle(),
    supabase.from("students").select("id, status").eq("id", studentId).maybeSingle(),
  ]);
  if (!batch) return jsonError("Batch not found.", 404);
  if (!student) return jsonError("Student not found.", 404);
  if (batch.status !== "active") return jsonError("Activate the batch before enrolling students.", 400);
  if (student.status !== "active") return jsonError("Only active students can be enrolled.", 400);

  const { error } = await supabase.from("batch_students").insert({ batch_id: params.id, student_id: studentId });
  if (error) {
    if (error.code === "23505") return jsonError("That student is already enrolled in this batch.", 409);
    if (error.code === "42501") return jsonError("You don't have access to this action.", 403);
    return jsonError("Could not enrol the student.", 500);
  }
  return NextResponse.json({ ok: true }, { status: 201 });
}
