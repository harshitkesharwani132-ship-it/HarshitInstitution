import { NextResponse } from "next/server";
import { jsonError, readJson } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { createAdminClient } from "@/lib/supabase/admin";
import { attachParent, precheckParent } from "@/lib/students/parents";
import { canLinkParents } from "@/lib/students/permissions";
import { UUID, validateParentChoice } from "@/lib/students/validation";

/** Staff: link an existing parent account or create a new one and link it. A student may have several parents. */
export async function POST(request: Request, { params }: { params: { id: string } }) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  if (!UUID.test(params.id)) return jsonError("Student not found.", 404);
  if (!canLinkParents(gate.isOwner)) return jsonError("Only the owner can link parent accounts.", 403);

  const body = await readJson(request);
  const choice = validateParentChoice(body);
  if (!choice.ok) return jsonError(choice.error, 400);
  if (choice.value.mode === "none") return jsonError("Choose a parent account.", 400);

  const { data: student } = await gate.supabase.from("students").select("id").eq("id", params.id).maybeSingle();
  if (!student) return jsonError("Student not found.", 404);

  const check = await precheckParent(gate.supabase, choice.value);
  if (!check.ok) return NextResponse.json({ error: check.error, code: check.code, candidates: check.candidates }, { status: check.status });

  const admin = createAdminClient();
  const result = await attachParent({ supabase: gate.supabase, admin }, params.id, choice.value);
  if (!result.ok) return NextResponse.json({ error: result.error, credential: result.credential }, { status: result.status });
  return NextResponse.json({ ok: true, credential: result.credential }, { status: 201 });
}
