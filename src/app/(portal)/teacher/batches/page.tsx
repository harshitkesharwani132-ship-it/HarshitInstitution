import type { Metadata } from "next";
import { PortalPage } from "@/components/auth/PortalPage";
import { BatchManager } from "@/components/batches/BatchManager";
import { ErrorNote, PageHeader } from "@/components/teacher/blocks";
import { TeacherShell } from "@/components/teacher/TeacherShell";
import { resolvePortalAccess } from "@/lib/auth/access";
import { loadBatchPageData } from "@/lib/batches/data";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Batch management" };
export const dynamic = "force-dynamic";

export default async function TeacherBatchesPage() {
  const access = await resolvePortalAccess("teacher");
  // Signed-out: redirect. Parent / student / owner (wrong role), inactive, must-change-password: blocked states from PortalPage.
  if (access.status !== "ok") return <PortalPage roleId="teacher" />;

  const supabase = createClient();
  const data = supabase ? await loadBatchPageData(supabase) : null;

  return (
    <TeacherShell profile={access.profile}>
      <PageHeader title="Batch management" description="Create and edit batches, and enrol existing students. Teacher assignments are managed by the owner." />
      {data ? (
        <BatchManager
          batches={data.batches}
          subjects={data.subjects}
          teachers={data.teachers}
          teacherNamesAvailable={data.teacherNamesAvailable}
          canAssignTeachers={false}
        />
      ) : (
        <div className="mt-6">
          <ErrorNote>We couldn&rsquo;t load the batches. Please refresh to try again.</ErrorNote>
        </div>
      )}
    </TeacherShell>
  );
}
