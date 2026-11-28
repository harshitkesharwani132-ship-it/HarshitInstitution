import "server-only";
import { NextResponse } from "next/server";
import { resolvePortalAccess, type PortalProfile } from "@/lib/auth/access";
import { createAdminClient } from "@/lib/supabase/admin";

type Admin = NonNullable<ReturnType<typeof createAdminClient>>;

export function jsonError(message: string, status: number) {
  return NextResponse.json({ error: message }, { status });
}

/** Cross-site form posts can't send JSON without a CORS preflight, so requiring it blocks simple CSRF. */
export async function readJson(request: Request): Promise<Record<string, unknown> | null> {
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) return null;
  try {
    const body = await request.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

/**
 * Gate for every owner-only API. Re-verifies on the server that the caller is an ACTIVE OWNER
 * whose password is not pending a change. Teachers and everyone else get 401/403.
 */
export async function requireOwner(): Promise<
  { ok: true; admin: Admin; owner: PortalProfile } | { ok: false; response: NextResponse }
> {
  const access = await resolvePortalAccess("owner");
  if (access.status === "signed-out") return { ok: false, response: jsonError("Please sign in.", 401) };
  if (access.status !== "ok") return { ok: false, response: jsonError("You don't have access to this action.", 403) };
  const admin = createAdminClient();
  if (!admin) return { ok: false, response: jsonError("Server is not configured for this action.", 503) };
  return { ok: true, admin, owner: access.profile };
}
