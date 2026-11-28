import type { Metadata } from "next";
import Link from "next/link";
import { BookOpen, CalendarCheck, GraduationCap, Layers } from "lucide-react";
import { PortalPage } from "@/components/auth/PortalPage";
import { EmptyNote, ErrorNote, SectionCard, StatusPill } from "@/components/teacher/blocks";
import { TeacherShell } from "@/components/teacher/TeacherShell";
import { Card } from "@/components/ui/Card";
import { IconTile } from "@/components/ui/IconTile";
import { resolvePortalAccess } from "@/lib/auth/access";
import { createClient } from "@/lib/supabase/server";
import { loadDashboard, type Section } from "@/lib/teacher/dashboard-data";
import { formatDateOnly, formatTime, formatTimestamp } from "@/lib/teacher/format";

export const metadata: Metadata = { title: "Teacher dashboard" };
export const dynamic = "force-dynamic";

function StatCard({ label, icon, value, hint }: { label: string; icon: typeof Layers; value: Section<number>; hint?: string }) {
  return (
    <Card className="flex items-center gap-4 p-5">
      <IconTile icon={icon} />
      <div className="min-w-0">
        <p className="text-sm text-muted">{label}</p>
        {value.ok ? (
          <p className="text-2xl font-bold text-ink">{value.data}</p>
        ) : (
          <p className="text-sm font-medium text-ink">Unavailable</p>
        )}
        {hint ? <p className="text-xs text-muted">{hint}</p> : null}
      </div>
    </Card>
  );
}

export default async function TeacherDashboardPage() {
  const access = await resolvePortalAccess("teacher");
  // Signed-out visitors are redirected, and wrong-role / inactive / must-change-password states are rendered by PortalPage.
  if (access.status !== "ok") return <PortalPage roleId="teacher" />;
  const { profile } = access;

  const supabase = createClient();
  const data = supabase ? await loadDashboard(supabase, profile.id) : null;

  return (
    <TeacherShell profile={profile}>
      <div className="relative overflow-hidden rounded-3xl border border-line bg-surface p-6 shadow-card sm:p-8">
        <span aria-hidden="true" className="absolute left-6 top-0 h-1 w-12 rounded-b-full bg-brass sm:left-8" />
        <p className="text-sm font-medium text-muted">Welcome back</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-ink sm:text-3xl">{profile.full_name}</h1>
        <p className="mt-2 text-sm text-muted">
          Teacher ID: <span className="font-mono text-ink">{profile.login_id}</span>
        </p>
      </div>

      {!data ? (
        <div className="mt-8">
          <ErrorNote>The portal isn&rsquo;t connected to the database right now, so no figures can be shown.</ErrorNote>
        </div>
      ) : (
        <div className="mt-8 space-y-8">
          <section aria-label="Summary" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <StatCard label="Active batches" icon={Layers} value={data.activeBatches} />
            <StatCard label="Active students" icon={GraduationCap} value={data.activeStudents} />
            <StatCard label="Sessions, last 7 days" icon={CalendarCheck} value={data.sessionsLast7Days} hint="Excludes cancelled" />
            <StatCard
              label="Attendance marked, last 7 days"
              icon={CalendarCheck}
              value={data.attendanceLast7Days.ok ? { ok: true, data: data.attendanceLast7Days.data.total } : { ok: false }}
            />
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <SectionCard title="Attendance activity (last 7 days)">
              {!data.attendanceLast7Days.ok ? (
                <ErrorNote />
              ) : data.attendanceLast7Days.data.total === 0 ? (
                <EmptyNote>No attendance has been marked in the last 7 days.</EmptyNote>
              ) : (
                <dl className="grid grid-cols-3 gap-3 text-center">
                  {(
                    [
                      ["Present", data.attendanceLast7Days.data.present],
                      ["Late", data.attendanceLast7Days.data.late],
                      ["Absent", data.attendanceLast7Days.data.absent],
                    ] as const
                  ).map(([label, count]) => (
                    <div key={label} className="rounded-xl bg-brand-soft/60 px-3 py-4">
                      <dt className="text-sm text-muted">{label}</dt>
                      <dd className="mt-1 text-2xl font-bold text-ink">{count}</dd>
                    </div>
                  ))}
                </dl>
              )}
            </SectionCard>

            <SectionCard title="My batches">
              {!data.myBatches.ok ? (
                <ErrorNote />
              ) : data.myBatches.data.length === 0 ? (
                <EmptyNote>No batches are assigned to you yet.</EmptyNote>
              ) : (
                <ul className="divide-y divide-line">
                  {data.myBatches.data.map((batch) => (
                    <li key={batch.id} className="flex items-center justify-between gap-3 py-2.5">
                      <span className="font-medium text-ink">{batch.name}</span>
                      {batch.classGrade ? <span className="text-sm text-muted">{batch.classGrade}</span> : null}
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            <SectionCard title="Upcoming sessions">
              {!data.upcomingSessions.ok ? (
                <ErrorNote />
              ) : data.upcomingSessions.data.length === 0 ? (
                <EmptyNote>No upcoming sessions are scheduled.</EmptyNote>
              ) : (
                <ul className="divide-y divide-line">
                  {data.upcomingSessions.data.map((session) => (
                    <li key={session.id} className="py-2.5">
                      <p className="font-medium text-ink">{session.batch ?? "Batch"}</p>
                      <p className="text-sm text-muted">
                        {formatDateOnly(session.date)}
                        {session.startTime ? ` · ${formatTime(session.startTime)}` : ""}
                        {session.topic ? ` · ${session.topic}` : ""}
                      </p>
                    </li>
                  ))}
                </ul>
              )}
            </SectionCard>

            <SectionCard title="Recent study materials">
              {!data.recentMaterials.ok ? (
                <ErrorNote />
              ) : data.recentMaterials.data.length === 0 ? (
                <EmptyNote>No study materials have been added yet.</EmptyNote>
              ) : (
                <>
                  <ul className="divide-y divide-line">
                    {data.recentMaterials.data.map((material) => (
                      <li key={material.id} className="flex items-start justify-between gap-3 py-2.5">
                        <div className="min-w-0">
                          <p className="truncate font-medium text-ink">{material.title}</p>
                          <p className="text-sm text-muted">
                            {material.subject ? `${material.subject} · ` : ""}
                            {formatTimestamp(material.createdAt)}
                          </p>
                        </div>
                        <StatusPill>{material.status}</StatusPill>
                      </li>
                    ))}
                  </ul>
                  <Link
                    href="/teacher/study-materials"
                    className="mt-3 inline-flex items-center gap-1.5 rounded text-sm font-medium text-brand underline-offset-4 hover:underline"
                  >
                    <BookOpen className="h-4 w-4" aria-hidden="true" /> View all study materials
                  </Link>
                </>
              )}
            </SectionCard>
          </div>
        </div>
      )}
    </TeacherShell>
  );
}
