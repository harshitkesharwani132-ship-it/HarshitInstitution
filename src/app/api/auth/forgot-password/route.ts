import { NextResponse } from "next/server";
import { isInternalEmail, loginIdKey } from "@/lib/auth/login-id";
import { readJson } from "@/lib/auth/owner";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

/**
 * Email reset for accounts that have a real email. The answer is always the same so IDs can't be probed.
 * Accounts without a real email (internal address) use an owner-issued temporary password instead.
 */
export async function POST(request: Request) {
  const body = await readJson(request);
  const loginId = typeof body?.loginId === "string" ? body.loginId.trim() : "";
  const reply = NextResponse.json({ ok: true });

  if (!loginId || loginId.length > 64) return reply;
  const admin = createAdminClient();
  const supabase = createClient();
  if (!admin || !supabase) return NextResponse.json({ error: "Password reset is not available yet." }, { status: 503 });

  const { data: row } = await admin
    .from("profiles")
    .select("email, account_status")
    .eq("login_id_key", loginIdKey(loginId))
    .maybeSingle();

  if (row && row.account_status === "active" && !isInternalEmail(row.email)) {
    const origin = new URL(request.url).origin;
    await supabase.auth.resetPasswordForEmail(row.email, {
      redirectTo: `${origin}/auth/callback?next=/reset-password`,
    });
  }
  return reply;
}
