import type { Metadata } from "next";
import { PortalPage } from "@/components/auth/PortalPage";
import { resolvePortalAccess } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { embeddedName } from "@/lib/teacher/format";

export const metadata: Metadata = { title: "Parent dashboard" };
export const dynamic = "force-dynamic";

export default async function ParentDashboardPage() {
  const access = await resolvePortalAccess("parent");
  if (access.status !== "ok") return <PortalPage roleId="parent" />;

  // Read as the parent: RLS returns only linked children and their batches.
  const supabase = createClient();
  const [childrenRes, enrolRes] = supabase
    ? await Promise.all([
        supabase.from("students").select("id, student_code, full_name, class_grade").order("full_name", { ascending: true }),
        supabase.from("batch_students").select("student_id, batches(name)").eq("status", "active"),
      ])
    : [null, null];

  const batchesByChild = new Map<string, string[]>();
  for (const row of enrolRes?.data ?? []) {
    const name = embeddedName((row as { batches: unknown }).batches);
    if (!name) continue;
    const sid = (row as { student_id: string }).student_id;
    batchesByChild.set(sid, [...(batchesByChild.get(sid) ?? []), name]);
  }
  const children = childrenRes?.data ?? [];

  return (
    <PortalPage roleId="parent">
      <section className="mt-8">
        <h2 className="font-semibold text-ink">My children</h2>
        {childrenRes?.error ? (
          <p role="alert" className="mt-3 text-sm text-muted">We couldn&rsquo;t load this. Please refresh.</p>
        ) : children.length === 0 ? (
          <p className="mt-3 text-sm text-muted">No child is linked to your account yet. Please contact the institute.</p>
        ) : (
          <ul className="mt-3 grid gap-3 sm:grid-cols-2">
            {children.map((c) => (
              <li key={c.id} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
                <p className="font-semibold text-ink">{c.full_name}</p>
                <p className="text-sm text-muted">
                  <span className="font-mono">{c.student_code}</span>
                  {c.class_grade ? ` · Class ${c.class_grade}` : ""}
                </p>
                <p className="text-sm text-muted">{(batchesByChild.get(c.id) ?? []).join(", ") || "Not enrolled in a batch yet"}</p>
              </li>
            ))}
          </ul>
        )}
      </section>
    </PortalPage>
  );
}
