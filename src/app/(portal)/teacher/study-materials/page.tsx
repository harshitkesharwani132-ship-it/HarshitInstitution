import type { Metadata } from "next";
import { PortalPage } from "@/components/auth/PortalPage";
import { EmptyNote, ErrorNote, PageHeader, StatusPill } from "@/components/teacher/blocks";
import { TeacherShell } from "@/components/teacher/TeacherShell";
import { resolvePortalAccess } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { embeddedName, formatTime, formatTimestamp } from "@/lib/teacher/format";

export const metadata: Metadata = { title: "Study Materials" };
export const dynamic = "force-dynamic";

export default async function TeacherStudyMaterialsPage() {
  const access = await resolvePortalAccess("teacher");
  if (access.status !== "ok") return <PortalPage roleId="teacher" />;

  const supabase = createClient();
  const { data, error } = supabase
    ? await supabase
        .from("study_materials")
        .select("id, title, description, status, created_at, subjects(name)")
        .neq("status", "archived")
        .order("created_at", { ascending: false })
        .limit(100)
    : { data: null, error: true };

  return (
    <TeacherShell profile={access.profile}>
      <PageHeader title="Study Materials" description="Materials added for the institute. Uploading comes in a later update." />
      <div className="mt-6">
        {error || !data ? (
          <ErrorNote />
        ) : data.length === 0 ? (
          <EmptyNote>No study materials have been added yet.</EmptyNote>
        ) : (
          <ul className="space-y-3">
            {data.map((material) => (
              <li key={material.id} className="rounded-2xl border border-line bg-surface p-4 shadow-card">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="font-semibold text-ink">{material.title}</p>
                    <p className="text-sm text-muted">
                      {embeddedName(material.subjects) ? `${embeddedName(material.subjects)} · ` : ""}
                      {formatTimestamp(material.created_at)}
                    </p>
                    {material.description ? <p className="mt-1 text-sm text-muted">{material.description}</p> : null}
                  </div>
                  <StatusPill>{material.status}</StatusPill>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </TeacherShell>
  );
}
