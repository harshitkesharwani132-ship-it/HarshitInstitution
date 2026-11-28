import type { Metadata } from "next";
import Link from "next/link";
import { PortalPage } from "@/components/auth/PortalPage";
import { StudentManager } from "@/components/students/StudentManager";
import { ErrorNote } from "@/components/teacher/blocks";
import { resolvePortalAccess } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { loadStudentPageData } from "@/lib/students/data";

export const metadata: Metadata = { title: "Owner · Student management" };
export const dynamic = "force-dynamic";

export default async function OwnerStudentsPage() {
  const access = await resolvePortalAccess("owner");
  const supabase = access.status === "ok" ? createClient() : null;
  const data = supabase ? await loadStudentPageData(supabase) : null;

  return (
    <PortalPage roleId="owner">
      {access.status === "ok" ? (
        <>
          <p className="mt-2 text-sm text-muted">
            <Link href="/teacher/owner" className="rounded font-medium text-brand underline-offset-4 hover:underline">
              ← Teacher accounts
            </Link>
            {" · "}Student management: register students, link parents and assign batches.
          </p>
          {data ? (
            <StudentManager students={data.students} parents={data.parents} batches={data.batches} canLinkParents />
          ) : (
            <div className="mt-6">
              <ErrorNote>We couldn&rsquo;t load the students. Please refresh to try again.</ErrorNote>
            </div>
          )}
        </>
      ) : null}
    </PortalPage>
  );
}
