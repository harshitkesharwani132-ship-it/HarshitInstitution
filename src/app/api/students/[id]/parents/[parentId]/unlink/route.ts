import { NextResponse } from "next/server";
import { jsonError } from "@/lib/auth/owner";
import { requireStaff } from "@/lib/auth/staff";
import { canLinkParents } from "@/lib/students/permissions";
import { UUID } from "@/lib/students/validation";

/** Staff: end a parent link (status inactive; the row is kept). The parent and student accounts are untouched. */
export async function POST(request: Request, { params }: { params: { id: string; parentId: string } }) {
  const gate = await requireStaff();
  if (!gate.ok) return gate.response;
  if (!UUID.test(params.id) || !UUID.test(params.parentId)) return jsonError("Link not found.", 404);
  if (!canLinkParents(gate.isOwner)) return jsonError("Only the owner can change parent links.", 403);
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return jsonError("Invalid request.", 400);

  const { data, error } = await gate.supabase
    .from("parent_student_links")
    .update({ status: "inactive" })
    .eq("student_id", params.id)
    .eq("parent_id", params.parentId)
    .eq("status", "active")
    .select("id");
  if (error) return jsonError("Could not remove the link.", 500);
  // RLS filters rows silently, so 0 rows also covers "not allowed".
  if (!data || data.length === 0) return jsonError("That parent is not currently linked, or you don't have permission to change links.", 404);
  return NextResponse.json({ ok: true });
}
