import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { embeddedName } from "@/lib/teacher/format";
import type { BatchRow, SubjectOption, TeacherOption } from "@/lib/batches/types";

export interface BatchPageData {
  batches: BatchRow[];
  subjects: SubjectOption[];
  teachers: TeacherOption[];
  /** False when the teacher directory could not be read (e.g. migration 20260104000000 not applied yet). */
  teacherNamesAvailable: boolean;
}

/** Loads everything the batch list needs, as the signed-in user, so RLS decides what is visible. Returns null on failure. */
export async function loadBatchPageData(supabase: SupabaseClient): Promise<BatchPageData | null> {
  const [batchesRes, subjectsRes, assignmentsRes, enrolmentsRes, teachersRes] = await Promise.all([
    supabase
      .from("batches")
      .select("id, name, class_grade, subject_id, schedule_days, start_time, end_time, schedule_notes, status, subjects(name)")
      .order("name", { ascending: true })
      .limit(1000),
    supabase.from("subjects").select("id, name").eq("status", "active").order("name", { ascending: true }),
    supabase.from("batch_teachers").select("batch_id, teacher_id").eq("status", "active").limit(5000),
    supabase.from("batch_students").select("batch_id").eq("status", "active").limit(20000),
    supabase.from("staff_teacher_directory").select("id, login_id, full_name, account_status").order("full_name", { ascending: true }),
  ]);

  if (batchesRes.error || !batchesRes.data || assignmentsRes.error || enrolmentsRes.error) return null;

  const teacherIdsByBatch = new Map<string, string[]>();
  for (const row of assignmentsRes.data ?? []) {
    const list = teacherIdsByBatch.get(row.batch_id) ?? [];
    list.push(row.teacher_id);
    teacherIdsByBatch.set(row.batch_id, list);
  }
  const countByBatch = new Map<string, number>();
  for (const row of enrolmentsRes.data ?? []) countByBatch.set(row.batch_id, (countByBatch.get(row.batch_id) ?? 0) + 1);

  const batches: BatchRow[] = batchesRes.data.map((row) => ({
    id: row.id,
    name: row.name,
    classGrade: row.class_grade ?? null,
    subjectId: row.subject_id ?? null,
    subjectName: embeddedName(row.subjects),
    scheduleDays: row.schedule_days ?? [],
    startTime: row.start_time ?? null,
    endTime: row.end_time ?? null,
    scheduleNotes: row.schedule_notes ?? null,
    status: row.status,
    teacherIds: teacherIdsByBatch.get(row.id) ?? [],
    enrolledCount: countByBatch.get(row.id) ?? 0,
  }));

  const teacherNamesAvailable = !teachersRes.error && Array.isArray(teachersRes.data);
  return {
    batches,
    subjects: (subjectsRes.data ?? []).map((s) => ({ id: s.id, name: s.name })),
    teachers: teacherNamesAvailable
      ? (teachersRes.data ?? []).map((t) => ({ id: t.id, loginId: t.login_id, fullName: t.full_name, active: t.account_status === "active" }))
      : [],
    teacherNamesAvailable,
  };
}
