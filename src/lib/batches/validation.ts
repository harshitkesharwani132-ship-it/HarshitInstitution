// Pure validation (no imports) so it can be unit-tested with plain Node.
const WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const STATUSES = ["active", "inactive", "completed", "archived"];
const TIME = /^([01]\d|2[0-3]):[0-5]\d$/;
export const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export interface BatchInput {
  name: string;
  class_grade: string | null;
  subject_id: string | null;
  schedule_days: string[];
  start_time: string | null;
  end_time: string | null;
  schedule_notes: string | null;
  status: string;
}

type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function optionalText(value: unknown, max: number, label: string): Result<string | null> {
  if (value === undefined || value === null) return { ok: true, value: null };
  if (typeof value !== "string") return { ok: false, error: `${label} is not valid.` };
  const trimmed = value.trim();
  if (trimmed.length > max) return { ok: false, error: `${label} must be at most ${max} characters.` };
  return { ok: true, value: trimmed === "" ? null : trimmed };
}

/**
 * Validates a create or edit payload. `partial` (edit) only checks the fields that are present;
 * the returned object contains only those fields.
 */
export function validateBatch(body: Record<string, unknown>, partial: boolean): Result<Partial<BatchInput>> {
  const out: Partial<BatchInput> = {};

  if (!partial || body.name !== undefined) {
    if (typeof body.name !== "string" || body.name.trim() === "") return { ok: false, error: "Enter a batch name." };
    if (body.name.trim().length > 120) return { ok: false, error: "Batch name must be at most 120 characters." };
    out.name = body.name.trim();
  }

  if (!partial || body.classGrade !== undefined) {
    const grade = optionalText(body.classGrade, 60, "Class or grade");
    if (!grade.ok) return grade;
    out.class_grade = grade.value;
  }

  if (!partial || body.subjectId !== undefined) {
    const raw = body.subjectId;
    if (raw === undefined || raw === null || raw === "") out.subject_id = null;
    else if (typeof raw === "string" && UUID.test(raw)) out.subject_id = raw;
    else return { ok: false, error: "Choose a valid subject." };
  }

  if (!partial || body.scheduleDays !== undefined) {
    const days = body.scheduleDays ?? [];
    if (!Array.isArray(days) || days.some((d) => typeof d !== "string" || !WEEKDAYS.includes(d))) {
      return { ok: false, error: "Choose valid schedule days." };
    }
    out.schedule_days = WEEKDAYS.filter((d) => (days as string[]).includes(d)); // de-duplicated, week order
  }

  const timesGiven = !partial || body.startTime !== undefined || body.endTime !== undefined;
  if (timesGiven) {
    const start = body.startTime === undefined || body.startTime === "" || body.startTime === null ? null : body.startTime;
    const end = body.endTime === undefined || body.endTime === "" || body.endTime === null ? null : body.endTime;
    if ((start !== null && (typeof start !== "string" || !TIME.test(start))) || (end !== null && (typeof end !== "string" || !TIME.test(end)))) {
      return { ok: false, error: "Enter times as HH:MM." };
    }
    if ((start === null) !== (end === null)) return { ok: false, error: "Enter both a start time and an end time, or leave both empty." };
    if (start !== null && end !== null && end <= start) return { ok: false, error: "End time must be after start time." };
    out.start_time = start as string | null;
    out.end_time = end as string | null;
  }

  if (!partial || body.scheduleNotes !== undefined) {
    const notes = optionalText(body.scheduleNotes, 500, "Schedule notes");
    if (!notes.ok) return notes;
    out.schedule_notes = notes.value;
  }

  if (!partial || body.status !== undefined) {
    const status = body.status === undefined && !partial ? "active" : body.status;
    if (typeof status !== "string" || !STATUSES.includes(status)) return { ok: false, error: "Choose a valid status." };
    out.status = status;
  }

  if (partial && Object.keys(out).length === 0) return { ok: false, error: "Nothing to change." };
  return { ok: true, value: out };
}

/** Validates a list of teacher ids for assignment. Duplicates are collapsed. */
export function validateTeacherIds(value: unknown): Result<string[]> {
  if (!Array.isArray(value) || value.length > 50) return { ok: false, error: "Choose valid teachers." };
  if (value.some((id) => typeof id !== "string" || !UUID.test(id))) return { ok: false, error: "Choose valid teachers." };
  return { ok: true, value: Array.from(new Set((value as string[]).map((id) => id.toLowerCase()))) };
}
