import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { validateBatch } from "@/lib/batches/validation";

/** Staff (teacher or owner): create a batch. RLS (batches_staff_insert) enforces it again in the database. */
export async function POST(request: Request) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;

  const body = await readJson(request);
  if (!body) return jsonError("Invalid request.", 400);
  const parsed = validateBatch(body, false);
  if (!parsed.ok) return jsonError(parsed.error, 400);

  const { data, error } = await gate.supabase
    .from("batches")
    .insert(parsed.value)
    .select("id, name")
    .single();

  if (error || !data) {
    if (error?.code === "23505") return jsonError("A batch with that name already exists.", 409);
    if (error?.code === "23503") return jsonError("The chosen subject no longer exists.", 400);
    if (error?.code === "42501") return jsonError("You don't have access to this action.", 403);
    return jsonError("Could not create the batch.", 500);
  }
  return NextResponse.json({ batch: data }, { status: 201 });
}
