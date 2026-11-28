import type { Metadata } from "next";
import Link from "next/link";
import { PortalPage } from "@/components/auth/PortalPage";
import { BatchManager } from "@/components/batches/BatchManager";
import { ErrorNote } from "@/components/teacher/blocks";
import { resolvePortalAccess } from "@/lib/auth/access";
import { loadBatchPageData } from "@/lib/batches/data";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Owner · Batch management" };
export const dynamic = "force-dynamic";

export default async function OwnerBatchesPage() {
  const access = await resolvePortalAccess("owner");
  const supabase = access.status === "ok" ? createClient() : null;
  const data = supabase ? await loadBatchPageData(supabase) : null;

  return (
    <PortalPage roleId="owner">
      {access.status === "ok" ? (
        <>
          <p className="mt-2 text-sm text-muted">
            <Link href="/teacher/owner" className="rounded font-medium text-brand underline-offset-4 hover:underline">
              ← Teacher accounts
            </Link>
            {" · "}Batch management: create batches, assign teachers and enrol students.
          </p>
          {data ? (
            <BatchManager
              batches={data.batches}
              subjects={data.subjects}
              teachers={data.teachers}
              teacherNamesAvailable={data.teacherNamesAvailable}
              canAssignTeachers
            />
          ) : (
            <div className="mt-6">
              <ErrorNote>We couldn&rsquo;t load the batches. Please refresh to try again.</ErrorNote>
            </div>
          )}
        </>
      ) : null}
    </PortalPage>
  );
}
