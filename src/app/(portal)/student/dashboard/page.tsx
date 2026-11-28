import type { Metadata } from "next";
import { PortalPage } from "@/components/auth/PortalPage";
import { resolvePortalAccess } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { embeddedName } from "@/lib/teacher/format";

export const metadata: Metadata = { title: "Student dashboard" };
export const dynamic = "force-dynamic";

export default async function StudentDashboardPage() {
  const access = await resolvePortalAccess("student");
  if (access.status !== "ok") return <PortalPage roleId="student" />;

  // Everything here is read as the student; RLS limits it to their own record, batches and the parent login ID function.
  const supabase = createClient();
  const [studentRes, batchesRes, parentRes] = supabase
    ? await Promise.all([
        supabase.from("students").select("student_code, full_name, class_grade").limit(1).maybeSingle(),
        supabase.from("batch_students").select("batches(name)").eq("status", "active"),
        supabase.rpc("get_my_parent_login_ids"),
      ])
    : [null, null, null];

  const batches = (batchesRes?.data ?? []).map((r) => embeddedName((r as { batches: unknown }).batches)).filter((n): n is string => Boolean(n));
  const parentIds = (parentRes?.data ?? []).map((r: { parent_login_id: string }) => r.parent_login_id);

  return (
    <PortalPage roleId="student">
      <div className="mt-8 grid gap-4 sm:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-card">
          <h2 className="font-semibold text-ink">My batches</h2>
          {batchesRes?.error ? (
            <p role="alert" className="mt-3 text-sm text-muted">We couldn&rsquo;t load your batches. Please refresh.</p>
          ) : batches.length === 0 ? (
            <p className="mt-3 text-sm text-muted">You are not assigned to a batch yet.</p>
          ) : (
            <ul className="mt-3 space-y-1 text-sm text-ink">{batches.map((n) => <li key={n}>{n}</li>)}</ul>
          )}
        </section>
        <section className="rounded-2xl border border-line bg-surface p-5 shadow-card">
          <h2 className="font-semibold text-ink">My parent&rsquo;s login ID</h2>
          {parentRes?.error ? (
            <p role="alert" className="mt-3 text-sm text-muted">We couldn&rsquo;t load this. Please refresh.</p>
          ) : parentIds.length === 0 ? (
            <p className="mt-3 text-sm text-muted">No parent account is linked yet.</p>
          ) : (
            <ul className="mt-3 space-y-1 font-mono text-sm text-ink">{parentIds.map((id: string) => <li key={id}>{id}</li>)}</ul>
          )}
          <p className="mt-3 text-xs text-muted">Only the ID is shown. Passwords can&rsquo;t be seen or changed here.</p>
        </section>
        {studentRes?.data ? (
          <p className="text-sm text-muted sm:col-span-2">
            Student ID <span className="font-mono text-ink">{studentRes.data.student_code}</span>
            {studentRes.data.class_grade ? ` · Class ${studentRes.data.class_grade}` : ""}
          </p>
        ) : null}
      </div>
    </PortalPage>
  );
}
