"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Spinner } from "@/components/ui/Spinner";
import { Button } from "@/components/ui/Button";
import { api } from "@/lib/batches/client";
import type { AvailableStudent, BatchRow, EnrolledStudent, TeacherOption } from "@/lib/batches/types";

/** Teachers (owner can edit) and enrolled students (teachers and owner can edit) for one batch. */
export function BatchDetail({
  batch,
  teachers,
  teacherNamesAvailable,
  canAssignTeachers,
  onChanged,
}: {
  batch: BatchRow;
  teachers: TeacherOption[];
  teacherNamesAvailable: boolean;
  canAssignTeachers: boolean;
  onChanged: (message: string) => void;
}) {
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [enrolled, setEnrolled] = useState<EnrolledStudent[]>([]);
  const [available, setAvailable] = useState<AvailableStudent[]>([]);
  const [search, setSearch] = useState("");
  const [pick, setPick] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selectedTeachers, setSelectedTeachers] = useState<string[]>(batch.teacherIds);

  const load = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    const result = await api<{ enrolled: EnrolledStudent[]; available: AvailableStudent[] }>(`/api/batches/${batch.id}/students`, "GET");
    if (!result.ok) setLoadError(result.error);
    else {
      setEnrolled(result.data.enrolled);
      setAvailable(result.data.available);
    }
    setLoading(false);
  }, [batch.id]);

  useEffect(() => {
    void load();
  }, [load]);

  useEffect(() => setSelectedTeachers(batch.teacherIds), [batch.teacherIds]);

  const matches = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q ? available.filter((s) => s.fullName.toLowerCase().includes(q) || s.studentCode.toLowerCase().includes(q)) : available;
    return list.slice(0, 50);
  }, [available, search]);

  async function enroll() {
    if (!pick || busy) return;
    setBusy(true);
    setError(null);
    const result = await api(`/api/batches/${batch.id}/students`, "POST", { studentId: pick });
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      void load(); // the list may be stale (e.g. someone else enrolled this student)
      return;
    }
    setPick("");
    setSearch("");
    await load();
    onChanged("Student enrolled.");
  }

  async function remove(student: EnrolledStudent) {
    if (busy) return;
    if (!window.confirm(`Remove ${student.fullName} (${student.studentCode}) from ${batch.name}?\n\nTheir student record, login and attendance history are kept. They can be enrolled again later.`)) return;
    setBusy(true);
    setError(null);
    const result = await api(`/api/batches/${batch.id}/students/${student.studentId}/remove`, "POST", {});
    setBusy(false);
    if (!result.ok) {
      setError(result.error);
      void load();
      return;
    }
    await load();
    onChanged(`${student.fullName} was removed from ${batch.name}.`);
  }

  async function saveTeachers() {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await api(`/api/batches/${batch.id}/teachers`, "PUT", { teacherIds: selectedTeachers });
    setBusy(false);
    if (!result.ok) return setError(result.error);
    onChanged(`Teacher assignments saved for ${batch.name}.`);
  }

  const assignable = teachers.filter((t) => t.active || batch.teacherIds.includes(t.id));
  const teacherDirty = selectedTeachers.slice().sort().join() !== batch.teacherIds.slice().sort().join();

  return (
    <div className="mt-4 space-y-6 border-t border-line pt-4">
      {error ? (
        <p role="alert" className="rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink">
          {error}
        </p>
      ) : null}

      <section aria-label="Teachers">
        <h3 className="font-semibold text-ink">Teachers</h3>
        {!teacherNamesAvailable ? (
          <p className="mt-2 text-sm text-muted">Teacher names can't be loaded yet. Apply the latest database migration (see docs/BATCH_MANAGEMENT.md).</p>
        ) : canAssignTeachers ? (
          <>
            {assignable.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No teacher accounts exist yet. Create one in the owner area first.</p>
            ) : (
              <ul className="mt-2 grid gap-2 sm:grid-cols-2">
                {assignable.map((t) => (
                  <li key={t.id}>
                    <label className="flex cursor-pointer items-center gap-3 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm">
                      <input
                        type="checkbox"
                        checked={selectedTeachers.includes(t.id)}
                        disabled={busy}
                        onChange={(e) => setSelectedTeachers((cur) => (e.target.checked ? [...cur, t.id] : cur.filter((id) => id !== t.id)))}
                      />
                      <span className="min-w-0">
                        <span className="font-medium text-ink">{t.fullName}</span>{" "}
                        <span className="font-mono text-muted">{t.loginId}</span>
                        {!t.active ? <span className="text-muted"> (inactive)</span> : null}
                      </span>
                    </label>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-3">
              <Button type="button" variant="secondary" onClick={saveTeachers} disabled={busy || !teacherDirty}>
                Save teachers
              </Button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-2 text-sm text-muted">
              {batch.teacherIds.length === 0
                ? "No teacher is assigned yet."
                : batch.teacherIds.map((id) => teachers.find((t) => t.id === id)?.fullName ?? "Teacher").join(", ")}
            </p>
            <p className="mt-1 text-xs text-muted">Only the owner can change teacher assignments.</p>
          </>
        )}
      </section>

      <section aria-label="Enrolled students">
        <h3 className="font-semibold text-ink">Enrolled students{!loading && !loadError ? ` (${enrolled.length})` : ""}</h3>
        {loading ? (
          <div className="mt-3">
            <Spinner label="Loading students" className="h-6 w-6" />
          </div>
        ) : loadError ? (
          <div role="alert" className="mt-2 rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink">
            {loadError}{" "}
            <button type="button" onClick={() => void load()} className="font-medium text-brand underline-offset-4 hover:underline">
              Try again
            </button>
          </div>
        ) : (
          <>
            {enrolled.length === 0 ? (
              <p className="mt-2 text-sm text-muted">No students are enrolled in this batch yet.</p>
            ) : (
              <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-surface">
                {enrolled.map((s) => (
                  <li key={s.enrollmentId} className="flex items-center justify-between gap-3 px-3 py-2.5">
                    <span className="min-w-0 text-sm">
                      <span className="font-medium text-ink">{s.fullName}</span> <span className="font-mono text-muted">{s.studentCode}</span>
                    </span>
                    <Button type="button" variant="ghost" onClick={() => void remove(s)} disabled={busy}>
                      Remove
                    </Button>
                  </li>
                ))}
              </ul>
            )}

            <div className="mt-4 space-y-2">
              <label htmlFor={`student-search-${batch.id}`} className="block text-sm font-medium text-ink">
                Add an existing student
              </label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <input
                  id={`student-search-${batch.id}`}
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value);
                    setPick("");
                  }}
                  placeholder="Search by name or student ID"
                  className="h-11 w-full rounded-xl border border-line bg-surface px-4 text-base text-ink placeholder:text-muted focus:border-brand"
                />
                <select
                  aria-label="Choose student"
                  value={pick}
                  onChange={(e) => setPick(e.target.value)}
                  className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink focus:border-brand"
                >
                  <option value="">{matches.length === 0 ? "No matching students" : "Choose a student"}</option>
                  {matches.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} ({s.studentCode})
                    </option>
                  ))}
                </select>
                <Button type="button" onClick={() => void enroll()} disabled={!pick || busy || batch.status !== "active"}>
                  Enrol
                </Button>
              </div>
              {batch.status !== "active" ? <p className="text-xs text-muted">Activate the batch to enrol students.</p> : null}
              {available.length === 0 ? <p className="text-xs text-muted">Every active student is already enrolled, or no student records exist yet.</p> : null}
            </div>
          </>
        )}
      </section>
    </div>
  );
}
