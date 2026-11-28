import type { Metadata } from "next";
import { PortalPage } from "@/components/auth/PortalPage";
import { EmptyNote, ErrorNote, PageHeader, StatusPill } from "@/components/teacher/blocks";
import { TeacherShell } from "@/components/teacher/TeacherShell";
import { resolvePortalAccess } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { embeddedName, formatDateOnly, formatTime } from "@/lib/teacher/format";

export const metadata: Metadata = { title: "Attendance" };
export const dynamic = "force-dynamic";

export default async function TeacherAttendancePage() {
  const access = await resolvePortalAccess("teacher");
  if (access.status !== "ok") return <PortalPage roleId="teacher" />;

  const supabase = createClient();
  const { data, error } = supabase
    ? await supabase
        .from("class_sessions")
        .select("id, session_date, start_time, topic, status, batches(name)")
        .order("session_date", { ascending: false })
        .limit(30)
    : { data: null, error: true };

  return (
    <TeacherShell profile={access.profile}>
      <PageHeader title="Attendance" description="Recent class sessions. Marking attendance comes in a later update." />
      <div className="mt-6">
        {error || !data ? (
          <ErrorNote />
        ) : data.length === 0 ? (
          <EmptyNote>No class sessions have been recorded yet.</EmptyNote>
        ) : (
          <ul className="divide-y divide-line overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
            {data.map((session) => (
              <li key={session.id} className="flex items-center justify-between gap-3 px-4 py-3">
                <div className="min-w-0">
                  <p className="truncate font-medium text-ink">{embeddedName(session.batches) ?? "Batch"}</p>
                  <p className="text-sm text-muted">
                    {formatDateOnly(session.session_date)}
                    {session.start_time ? ` · ${formatTime(session.start_time)}` : ""}
                    {session.topic ? ` · ${session.topic}` : ""}
                  </p>
                </div>
                <StatusPill>{session.status}</StatusPill>
              </li>
            ))}
          </ul>
        )}
      </div>
    </TeacherShell>
  );
}
