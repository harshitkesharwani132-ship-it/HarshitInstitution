import type { Metadata } from "next";
import Link from "next/link";
import { PortalPage } from "@/components/auth/PortalPage";
import { TeacherManager, type TeacherRow } from "@/components/owner/TeacherManager";
import { resolvePortalAccess } from "@/lib/auth/access";
import { isInternalEmail } from "@/lib/auth/login-id";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Owner" };
export const dynamic = "force-dynamic";

export default async function OwnerPage() {
  // PortalPage repeats this check and renders the blocked states; here we only load data for a verified owner.
  const access = await resolvePortalAccess("owner");
  let teachers: TeacherRow[] = [];
  let instituteName: string | null = null;
  let loadFailed = false;

  if (access.status === "ok") {
    const supabase = createClient();
    if (!supabase) {
      loadFailed = true;
    } else {
      // All reads run under RLS as the owner: only an active owner may select teacher profiles.
      const [profilesResult, assignmentsResult, instituteResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, login_id, full_name, email, account_status, must_change_password, created_at")
          .eq("role", "teacher")
          .order("full_name"),
        supabase.from("batch_teachers").select("teacher_id").eq("status", "active"),
        supabase.from("institutes").select("name").limit(1).maybeSingle(),
      ]);

      if (profilesResult.error) loadFailed = true;
      instituteName = instituteResult.data?.name ?? null;

      const batchCounts = new Map<string, number>();
      for (const row of assignmentsResult.data ?? []) {
        batchCounts.set(row.teacher_id, (batchCounts.get(row.teacher_id) ?? 0) + 1);
      }

      teachers = (profilesResult.data ?? []).map((row) => ({
        id: row.id,
        login_id: row.login_id,
        full_name: row.full_name,
        // Private internal Auth addresses are never shown; the owner only sees real emails.
        email: row.email && !isInternalEmail(row.email) ? row.email : "",
        account_status: row.account_status,
        must_change_password: Boolean(row.must_change_password),
        created_at: row.created_at ?? null,
        active_batches: assignmentsResult.error ? null : (batchCounts.get(row.id) ?? 0),
      }));
    }
  }

  return (
    <PortalPage roleId="owner">
      {access.status === "ok" ? (
        <>
          <p className="mt-2 text-sm text-muted">
            Owner ID: <span className="font-mono text-ink">{access.profile.login_id}</span>
            {instituteName ? ` · ${instituteName}` : ""}
          </p>
          <p className="mt-3 text-sm">
            <Link href="/teacher/owner/batches" className="rounded font-medium text-brand underline-offset-4 hover:underline">
              Manage batches →
            </Link>
            {" · "}
            <Link href="/teacher/owner/students" className="rounded font-medium text-brand underline-offset-4 hover:underline">
              Manage students →
            </Link>
          </p>
          <TeacherManager teachers={teachers} loadFailed={loadFailed} />
        </>
      ) : null}
    </PortalPage>
  );
}
