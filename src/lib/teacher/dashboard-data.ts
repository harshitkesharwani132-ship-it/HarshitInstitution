import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { dateInInstituteZone, embeddedName } from "@/lib/teacher/format";

export type Section<T> = { ok: true; data: T } | { ok: false };

export interface DashboardData {
  activeBatches: Section<number>;
  activeStudents: Section<number>;
  sessionsLast7Days: Section<number>;
  attendanceLast7Days: Section<{ present: number; late: number; absent: number; total: number }>;
  myBatches: Section<{ id: string; name: string; classGrade: string | null }[]>;
  upcomingSessions: Section<{ id: string; date: string; startTime: string | null; topic: string | null; batch: string | null }[]>;
  recentMaterials: Section<{ id: string; title: string; status: string; createdAt: string; subject: string | null }[]>;
}

type CountQuery = PromiseLike<{ count: number | null; error: unknown }>;

async function countOf(query: CountQuery): Promise<Section<number>> {
  try {
    const { count, error } = await query;
    return error || count === null ? { ok: false } : { ok: true, data: count };
  } catch {
    return { ok: false };
  }
}

async function guarded<T>(run: () => PromiseLike<{ data: unknown; error: unknown }>, map: (rows: any[]) => T): Promise<Section<T>> {
  try {
    const { data, error } = await run();
    if (error || !Array.isArray(data)) return { ok: false };
    return { ok: true, data: map(data) };
  } catch {
    return { ok: false };
  }
}

/**
 * All reads use the signed-in teacher's own session (anon key + JWT), so Row Level Security from
 * Prompt 3 decides what is visible. Nothing here uses the service-role key.
 * Each section fails independently, so one bad query never hides the others.
 */
export async function loadDashboard(supabase: SupabaseClient, teacherId: string): Promise<DashboardData> {
  const today = dateInInstituteZone(0);
  const weekStart = dateInInstituteZone(-6);
  const sinceIso = new Date(Date.now() - 7 * 86_400_000).toISOString();

  const attendanceCount = (status: "Present" | "Late" | "Absent") =>
    countOf(supabase.from("attendance_records").select("id", { count: "exact", head: true }).eq("status", status).gte("marked_at", sinceIso));

  const [activeBatches, activeStudents, sessionsLast7Days, present, late, absent, myBatches, upcomingSessions, recentMaterials] =
    await Promise.all([
      countOf(supabase.from("batches").select("id", { count: "exact", head: true }).eq("status", "active")),
      countOf(supabase.from("students").select("id", { count: "exact", head: true }).eq("status", "active")),
      countOf(
        supabase
          .from("class_sessions")
          .select("id", { count: "exact", head: true })
          .gte("session_date", weekStart)
          .lte("session_date", today)
          .neq("status", "cancelled"),
      ),
      attendanceCount("Present"),
      attendanceCount("Late"),
      attendanceCount("Absent"),
      guarded(
        () =>
          supabase
            .from("batch_teachers")
            .select("batch_id, batches(name, class_grade, status)")
            .eq("teacher_id", teacherId)
            .eq("status", "active"),
        (rows) =>
          rows
            .map((row) => {
              const batch = Array.isArray(row.batches) ? row.batches[0] : row.batches;
              return batch && batch.status === "active"
                ? { id: String(row.batch_id), name: String(batch.name), classGrade: (batch.class_grade as string | null) ?? null }
                : null;
            })
            .filter((row): row is { id: string; name: string; classGrade: string | null } => row !== null),
      ),
      guarded(
        () =>
          supabase
            .from("class_sessions")
            .select("id, session_date, start_time, topic, batches(name)")
            .eq("status", "scheduled")
            .gte("session_date", today)
            .order("session_date", { ascending: true })
            .order("start_time", { ascending: true })
            .limit(5),
        (rows) =>
          rows.map((row) => ({
            id: String(row.id),
            date: String(row.session_date),
            startTime: (row.start_time as string | null) ?? null,
            topic: (row.topic as string | null) ?? null,
            batch: embeddedName(row.batches),
          })),
      ),
      guarded(
        () =>
          supabase
            .from("study_materials")
            .select("id, title, status, created_at, subjects(name)")
            .neq("status", "archived")
            .order("created_at", { ascending: false })
            .limit(5),
        (rows) =>
          rows.map((row) => ({
            id: String(row.id),
            title: String(row.title),
            status: String(row.status),
            createdAt: String(row.created_at),
            subject: embeddedName(row.subjects),
          })),
      ),
    ]);

  const attendanceLast7Days: DashboardData["attendanceLast7Days"] =
    present.ok && late.ok && absent.ok
      ? { ok: true, data: { present: present.data, late: late.data, absent: absent.data, total: present.data + late.data + absent.data } }
      : { ok: false };

  return { activeBatches, activeStudents, sessionsLast7Days, attendanceLast7Days, myBatches, upcomingSessions, recentMaterials };
}
