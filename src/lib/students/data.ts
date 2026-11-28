import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import type { BatchOption, ParentOption, StudentRow } from "@/lib/students/types";

export interface StudentPageData {
  students: StudentRow[];
  parents: ParentOption[];
  batches: BatchOption[];
}

/** Loads the student list as the signed-in staff member, so RLS decides what is visible. Null on failure. */
export async function loadStudentPageData(supabase: SupabaseClient): Promise<StudentPageData | null> {
  const [studentsRes, linksRes, enrolRes, batchesRes, dirRes] = await Promise.all([
    supabase.from("students").select("id, student_code, full_name, class_grade, status, profile_id").order("full_name", { ascending: true }).limit(5000),
    supabase.from("parent_student_links").select("parent_id, student_id, relationship").eq("status", "active").limit(20000),
    supabase.from("batch_students").select("student_id, batch_id").eq("status", "active").limit(50000),
    supabase.from("batches").select("id, name, class_grade, status").order("name", { ascending: true }).limit(2000),
    supabase.from("staff_login_directory").select("id, login_id, full_name, role, account_status").limit(20000),
  ]);
  if (studentsRes.error || !studentsRes.data || linksRes.error || enrolRes.error || batchesRes.error || dirRes.error) return null;

  const directory = new Map((dirRes.data ?? []).map((d) => [d.id as string, d]));
  const batchById = new Map((batchesRes.data ?? []).map((b) => [b.id as string, b]));

  const parentsByStudent = new Map<string, StudentRow["parents"]>();
  for (const link of linksRes.data ?? []) {
    const parent = directory.get(link.parent_id);
    if (!parent) continue;
    const list = parentsByStudent.get(link.student_id) ?? [];
    list.push({ id: parent.id, loginId: parent.login_id, fullName: parent.full_name, active: parent.account_status === "active", relationship: link.relationship ?? null });
    parentsByStudent.set(link.student_id, list);
  }
  const batchesByStudent = new Map<string, StudentRow["batches"]>();
  for (const row of enrolRes.data ?? []) {
    const batch = batchById.get(row.batch_id);
    if (!batch) continue;
    const list = batchesByStudent.get(row.student_id) ?? [];
    list.push({ id: batch.id, name: batch.name });
    batchesByStudent.set(row.student_id, list);
  }

  const students: StudentRow[] = studentsRes.data.map((s) => {
    const login = s.profile_id ? directory.get(s.profile_id) : undefined;
    return {
      id: s.id,
      studentCode: s.student_code,
      fullName: s.full_name,
      classGrade: s.class_grade ?? null,
      status: s.status,
      hasLogin: Boolean(s.profile_id),
      loginActive: login ? login.account_status === "active" : false,
      parents: parentsByStudent.get(s.id) ?? [],
      batches: batchesByStudent.get(s.id) ?? [],
    };
  });

  const parents: ParentOption[] = (dirRes.data ?? [])
    .filter((d) => d.role === "parent")
    .map((d) => ({ id: d.id, loginId: d.login_id, fullName: d.full_name, active: d.account_status === "active" }))
    .sort((a, b) => a.fullName.localeCompare(b.fullName));

  const batches: BatchOption[] = (batchesRes.data ?? [])
    .filter((b) => b.status === "active")
    .map((b) => ({ id: b.id, name: b.name, classGrade: b.class_grade ?? null }));

  return { students, parents, batches };
}
