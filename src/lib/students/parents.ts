import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createAccount } from "@/lib/accounts/create";
import type { ParentChoice } from "@/lib/students/validation";
import type { Credential } from "@/lib/students/types";

export type ParentCheck =
  | { ok: true }
  | { ok: false; status: number; error: string; code?: string; candidates?: { id: string; loginId: string; fullName: string }[] };

/** Everything that can be rejected BEFORE anything is created: existing parent valid/active, no accidental duplicate parent. */
export async function precheckParent(supabase: SupabaseClient, choice: ParentChoice): Promise<ParentCheck> {
  if (choice.mode === "existing") {
    const { data } = await supabase
      .from("staff_login_directory")
      .select("id, account_status")
      .eq("id", choice.parentId)
      .eq("role", "parent")
      .maybeSingle();
    if (!data) return { ok: false, status: 404, error: "Parent account not found." };
    if (data.account_status !== "active") return { ok: false, status: 400, error: "That parent account is not active." };
  }
  if (choice.mode === "new" && !choice.confirmDuplicate) {
    const { data, error } = await supabase.from("staff_login_directory").select("id, login_id, full_name").eq("role", "parent").limit(5000);
    if (error) return { ok: false, status: 500, error: "Could not check for existing parent accounts." };
    const wanted = choice.fullName.trim().toLowerCase();
    const same = (data ?? []).filter((p) => String(p.full_name).trim().toLowerCase() === wanted);
    if (same.length > 0) {
      return {
        ok: false,
        status: 409,
        code: "duplicate_parent",
        error: "A parent account with this name already exists. Link that account instead, or confirm to create a new one.",
        candidates: same.map((p) => ({ id: p.id, loginId: p.login_id, fullName: p.full_name })),
      };
    }
  }
  return { ok: true };
}

export type AttachResult =
  | { ok: true; credential?: Credential }
  | { ok: false; status: number; error: string; credential?: Credential };

/**
 * Creates the parent account when needed (admin), then writes the link with the CALLER's session so
 * parent_student_links RLS decides. Assumes precheckParent() passed.
 */
export async function attachParent(
  ctx: { supabase: SupabaseClient; admin: SupabaseClient | null },
  studentId: string,
  choice: ParentChoice,
): Promise<AttachResult> {
  if (choice.mode === "none") return { ok: true };

  let parentId: string;
  let credential: Credential | undefined;
  if (choice.mode === "existing") {
    parentId = choice.parentId;
  } else {
    if (!ctx.admin) return { ok: false, status: 503, error: "Server is not configured for account creation." };
    const created = await createAccount(ctx.admin, { loginId: choice.loginId, fullName: choice.fullName, role: "parent", email: choice.email });
    if (!created.ok) return created;
    parentId = created.userId;
    credential = { role: "parent", loginId: choice.loginId, fullName: choice.fullName, temporaryPassword: created.temporaryPassword };
  }

  const { error } = await ctx.supabase
    .from("parent_student_links")
    .insert({ parent_id: parentId, student_id: studentId, relationship: choice.relationship });
  if (error) {
    const message =
      error.code === "23505"
        ? "That parent is already linked to this student."
        : error.code === "42501"
          ? "You don't have permission to link parents. Ask the owner."
          : "Could not link the parent.";
    // Return the credential too so a freshly created parent account is not lost silently.
    return {
      ok: false,
      status: error.code === "23505" ? 409 : error.code === "42501" ? 403 : 500,
      error: credential ? `${message} The new parent account was still created; its temporary password is shown once below.` : message,
      credential,
    };
  }
  return { ok: true, credential };
}
