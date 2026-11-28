// Pure validation (no imports) so it can be unit-tested with plain Node.
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
/** Same pattern as profiles.login_id (DB check constraint). */
export const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]{2,31}$/;
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const STUDENT_STATUSES = ["active", "inactive", "graduated"];

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

export type ParentChoice =
  | { mode: "none" }
  | { mode: "existing"; parentId: string; relationship: string | null }
  | { mode: "new"; loginId: string; fullName: string; email: string | null; relationship: string | null; confirmDuplicate: boolean };

export interface NewStudentInput {
  studentCode: string;
  fullName: string;
  classGrade: string | null;
  status: string;
  createLogin: boolean;
  parent: ParentChoice;
  batchIds: string[];
}

function text(value: unknown, max: number, label: string, required: boolean): Result<string | null> {
  if (value === undefined || value === null || (typeof value === "string" && value.trim() === "")) {
    return required ? { ok: false, error: `Enter ${label}.` } : { ok: true, value: null };
  }
  if (typeof value !== "string") return { ok: false, error: `${label[0].toUpperCase()}${label.slice(1)} is not valid.` };
  const t = value.trim();
  if (t.length > max) return { ok: false, error: `${label[0].toUpperCase()}${label.slice(1)} must be at most ${max} characters.` };
  return { ok: true, value: t };
}

export function validateParentChoice(raw: unknown): Result<ParentChoice> {
  if (raw === undefined || raw === null) return { ok: true, value: { mode: "none" } };
  if (typeof raw !== "object") return { ok: false, error: "Choose a valid parent option." };
  const p = raw as Record<string, unknown>;
  const relationship = text(p.relationship, 60, "relationship", false);
  if (!relationship.ok) return relationship;

  if (p.mode === "none" || p.mode === undefined) return { ok: true, value: { mode: "none" } };
  if (p.mode === "existing") {
    if (typeof p.parentId !== "string" || !UUID.test(p.parentId)) return { ok: false, error: "Choose a parent account." };
    return { ok: true, value: { mode: "existing", parentId: p.parentId.toLowerCase(), relationship: relationship.value } };
  }
  if (p.mode === "new") {
    const loginId = typeof p.loginId === "string" ? p.loginId.trim() : "";
    if (!ID_PATTERN.test(loginId)) return { ok: false, error: "Parent ID must be 3-32 characters: letters, numbers, dot, dash or underscore." };
    const name = text(p.fullName, 120, "the parent's full name", true);
    if (!name.ok) return name;
    const emailRaw = typeof p.email === "string" ? p.email.trim() : "";
    if (emailRaw && !EMAIL.test(emailRaw)) return { ok: false, error: "Enter a valid parent email or leave it empty." };
    return {
      ok: true,
      value: { mode: "new", loginId, fullName: name.value as string, email: emailRaw || null, relationship: relationship.value, confirmDuplicate: p.confirmDuplicate === true },
    };
  }
  return { ok: false, error: "Choose a valid parent option." };
}

export function validateBatchIds(value: unknown): Result<string[]> {
  if (value === undefined || value === null) return { ok: true, value: [] };
  if (!Array.isArray(value) || value.length > 30 || value.some((id) => typeof id !== "string" || !UUID.test(id))) {
    return { ok: false, error: "Choose valid batches." };
  }
  return { ok: true, value: Array.from(new Set((value as string[]).map((id) => id.toLowerCase()))) };
}

export function validateNewStudent(body: Record<string, unknown>): Result<NewStudentInput> {
  const code = typeof body.studentCode === "string" ? body.studentCode.trim() : "";
  if (!ID_PATTERN.test(code)) return { ok: false, error: "Student ID must be 3-32 characters: letters, numbers, dot, dash or underscore." };
  const name = text(body.fullName, 120, "the student's full name", true);
  if (!name.ok) return name;
  const grade = text(body.classGrade, 60, "class or grade", false);
  if (!grade.ok) return grade;
  const status = body.status === undefined ? "active" : body.status;
  if (typeof status !== "string" || !STUDENT_STATUSES.includes(status)) return { ok: false, error: "Choose a valid status." };
  const parent = validateParentChoice(body.parent);
  if (!parent.ok) return parent;
  const batchIds = validateBatchIds(body.batchIds);
  if (!batchIds.ok) return batchIds;
  return {
    ok: true,
    value: {
      studentCode: code,
      fullName: name.value as string,
      classGrade: grade.value,
      status,
      createLogin: body.createLogin !== false,
      parent: parent.value,
      batchIds: batchIds.value,
    },
  };
}

/** Edit: only fields that are present. The student ID (code) is deliberately not editable. */
export function validateStudentEdit(body: Record<string, unknown>): Result<{ full_name?: string; class_grade?: string | null; status?: string }> {
  const out: { full_name?: string; class_grade?: string | null; status?: string } = {};
  if (body.fullName !== undefined) {
    const name = text(body.fullName, 120, "the student's full name", true);
    if (!name.ok) return name;
    out.full_name = name.value as string;
  }
  if (body.classGrade !== undefined) {
    const grade = text(body.classGrade, 60, "class or grade", false);
    if (!grade.ok) return grade;
    out.class_grade = grade.value;
  }
  if (body.status !== undefined) {
    if (typeof body.status !== "string" || !STUDENT_STATUSES.includes(body.status)) return { ok: false, error: "Choose a valid status." };
    out.status = body.status;
  }
  if (Object.keys(out).length === 0) return { ok: false, error: "Nothing to change." };
  return { ok: true, value: out };
}

/** Next sequential ID such as STU-0007 from existing IDs (case-insensitive). */
export function nextSequentialId(prefix: string, existing: string[]): string {
  const re = new RegExp(`^${prefix}-(\\d+)$`, "i");
  let max = 0;
  for (const id of existing) {
    const m = re.exec(id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `${prefix}-${String(max + 1).padStart(4, "0")}`;
}
