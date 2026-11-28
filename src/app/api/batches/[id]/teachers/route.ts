import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { dateInInstituteZone } from "@/lib/teacher/format";
import { UUID, validateTeacherIds } from "@/lib/batches/validation";

/**
 * OWNER ONLY: set the full list of teachers assigned to a batch.
 * Prompt 3's RLS lets only the owner write batch_teachers, and that is not loosened here: teachers get 403.
 * Removed teachers are marked inactive with an end date (history kept), never deleted.
 */
export async function PUT(request: Request, { params }: { params: { id: string } }) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  if (!gate.isOwner) return jsonError("Only the owner can assign teachers to batches.", 403);
  if (!UUID.test(params.id)) return jsonError("Batch not found.", 404);

  const body = await readJson(request);
  const ids = validateTeacherIds(body?.teacherIds);
  if (!ids.ok) return jsonError(ids.error, 400);
  const wanted = ids.value;
  const { supabase } = gate;

  const { data: batch } = await supabase.from("batches").select("id").eq("id", params.id).maybeSingle();
  if (!batch) return jsonError("Batch not found.", 404);

  const { data: current, error: currentError } = await supabase
    .from("batch_teachers")
    .select("teacher_id")
    .eq("batch_id", params.id)
    .eq("status", "active");
  if (currentError) return jsonError("Could not read the current assignments.", 500);

  const active = new Set((current ?? []).map((row) => String(row.teacher_id).toLowerCase()));
  const toAdd = wanted.filter((id) => !active.has(id));
  const toRemove = Array.from(active).filter((id) => !wanted.includes(id));

  if (toAdd.length > 0) {
    const { data: valid, error: validError } = await supabase
      .from("staff_teacher_directory")
      .select("id")
      .in("id", toAdd)
      .eq("account_status", "active");
    if (validError) return jsonError("Could not verify the chosen teachers.", 500);
    if ((valid ?? []).length !== toAdd.length) return jsonError("Choose active teacher accounts only.", 400);

    const { error } = await supabase.from("batch_teachers").insert(toAdd.map((teacher_id) => ({ batch_id: params.id, teacher_id })));
    if (error) {
      if (error.code === "23505") return jsonError("A chosen teacher is already assigned to this batch.", 409);
      if (error.code === "23514") return jsonError("Only teacher accounts can be assigned to a batch.", 400);
      return jsonError("Could not save the assignments.", 500);
    }
  }

  if (toRemove.length > 0) {
    const { error } = await supabase
      .from("batch_teachers")
      .update({ status: "inactive", ended_on: dateInInstituteZone(0) })
      .eq("batch_id", params.id)
      .eq("status", "active")
      .in("teacher_id", toRemove);
    if (error) return jsonError("Some assignments were saved but a removal failed. Please reload and try again.", 500);
  }

  return NextResponse.json({ ok: true, added: toAdd.length, removed: toRemove.length });
}
