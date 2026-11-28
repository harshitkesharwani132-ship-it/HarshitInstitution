import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { UUID, validateBatch } from "@/lib/batches/validation";

/** Staff: edit a batch or activate/deactivate it (status). Batches are never deleted, so history is kept. */
export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  if (!UUID.test(params.id)) return jsonError("Batch not found.", 404);

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request.", 400);
  const parsed = validateBatch(body, true);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  // .select() lets us notice an update that RLS silently filtered out (0 rows).
  const { data, error } = await gate.supabase.from("batches").update(parsed.value).eq("id", params.id).select("id, name");

  if (error) {
    if (error.code === "23505") return jsonError("A batch with that name already exists.", 409);
    if (error.code === "23503") return jsonError("The chosen subject no longer exists.", 400);
    if (error.code === "23514") return jsonError("Those schedule details are not valid.", 400);
    return jsonError("Could not save changes.", 500);
  }
  if (!data || data.length === 0) return jsonError("Batch not found.", 404);
  return NextResponse.json({ batch: data[0] });
}
