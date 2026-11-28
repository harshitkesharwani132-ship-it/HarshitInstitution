import type { Metadata } from "next";
import { PortalPage } from "@/components/auth/PortalPage";
import { StudentManager } from "@/components/students/StudentManager";
import { ErrorNote, PageHeader } from "@/components/teacher/blocks";
import { TeacherShell } from "@/components/teacher/TeacherShell";
import { resolvePortalAccess } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { loadStudentPageData } from "@/lib/students/data";
import { canLinkParents } from "@/lib/students/permissions";

export const metadata: Metadata = { title: "Student management" };
export const dynamic = "force-dynamic";

export default async function TeacherStudentsPage() {
  const access = await resolvePortalAccess("teacher");
  if (access.status !== "ok") return <PortalPage roleId="teacher" />;

  const supabase = createClient();
  const data = supabase ? await loadStudentPageData(supabase) : null;

  return (
    <TeacherShell profile={access.profile}>
      <PageHeader title="Student management" description="Register students, link parent accounts and assign batches." />
      {data ? (
        <StudentManager students={data.students} parents={data.parents} batches={data.batches} canLinkParents={canLinkParents(false)} />
      ) : (
        <div className="mt-6">
          <ErrorNote>We couldn&rsquo;t load the students. Please refresh to try again.</ErrorNote>
        </div>
      )}
    </TeacherShell>
  );
}
