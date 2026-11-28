"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus, Search } from "lucide-react";
import { BatchDetail } from "@/components/batches/BatchDetail";
import { BatchForm } from "@/components/batches/BatchForm";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { api, formatClock } from "@/lib/batches/client";
import { BATCH_STATUSES, type BatchRow, type SubjectOption, type TeacherOption } from "@/lib/batches/types";

/** Searchable, filterable batch list with create / edit / activate / teachers / enrolment. Data comes from the server page. */
export function BatchManager({
  batches,
  subjects,
  teachers,
  teacherNamesAvailable,
  canAssignTeachers,
}: {
  batches: BatchRow[];
  subjects: SubjectOption[];
  teachers: TeacherOption[];
  teacherNamesAvailable: boolean;
  canAssignTeachers: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [subject, setSubject] = useState("all");
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<string | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);

  const teacherName = (id: string) => teachers.find((t) => t.id === id)?.fullName ?? "Teacher";

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return batches.filter((b) => {
      if (status !== "all" && b.status !== status) return false;
      if (subject !== "all" && b.subjectId !== subject) return false;
      if (!q) return true;
      const haystack = [b.name, b.classGrade, b.subjectName, ...b.teacherIds.map(teacherName)].filter(Boolean).join(" ").toLowerCase();
      return haystack.includes(q);
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [batches, query, status, subject, teachers]);

  function done(message: string) {
    setNotice(message);
    setError(null);
    router.refresh();
  }

  async function toggle(batch: BatchRow) {
    const next = batch.status === "active" ? "inactive" : "active";
    if (next === "inactive" && !window.confirm(`Deactivate ${batch.name}? Its students, teachers and history are kept; you can reactivate it any time.`)) return;
    setBusy(batch.id);
    setNotice(null);
    setError(null);
    const result = await api(`/api/batches/${batch.id}`, "PATCH", { status: next });
    setBusy(null);
    if (!result.ok) return setError(result.error);
    done(next === "active" ? `${batch.name} is active again.` : `${batch.name} was deactivated.`);
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="relative flex-1">
          <label htmlFor="batch-search" className="sr-only">
            Search batches
          </label>
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-muted" aria-hidden="true" />
          <input
            id="batch-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by batch, class, subject or teacher"
            className="h-12 w-full rounded-xl border border-line bg-surface pl-11 pr-4 text-base text-ink placeholder:text-muted focus:border-brand"
          />
        </div>
        <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="h-12 rounded-xl border border-line bg-surface px-3 text-base text-ink focus:border-brand">
          <option value="all">All statuses</option>
          {BATCH_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s[0].toUpperCase() + s.slice(1)}
            </option>
          ))}
        </select>
        <select aria-label="Filter by subject" value={subject} onChange={(e) => setSubject(e.target.value)} className="h-12 rounded-xl border border-line bg-surface px-3 text-base text-ink focus:border-brand">
          <option value="all">All subjects</option>
          {subjects.map((s) => (
            <option key={s.id} value={s.id}>
              {s.name}
            </option>
          ))}
        </select>
        <Button type="button" onClick={() => { setCreating((v) => !v); setEditing(null); }}>
          <Plus className="h-4 w-4" aria-hidden="true" /> New batch
        </Button>
      </div>

      {notice ? (
        <p role="status" className="rounded-xl border border-line bg-brand-soft px-4 py-3 text-sm text-ink">
          {notice}
        </p>
      ) : null}
      {error ? (
        <p role="alert" className="rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink">
          {error}
        </p>
      ) : null}

      {creating ? (
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold text-ink">New batch</h2>
          <BatchForm
            subjects={subjects}
            onCancel={() => setCreating(false)}
            onDone={(m) => {
              setCreating(false);
              done(m);
            }}
          />
        </Card>
      ) : null}

      {batches.length === 0 ? (
        <p className="rounded-xl bg-brand-soft/60 px-4 py-4 text-sm text-muted">No batches have been created yet. Use “New batch” to add the first one.</p>
      ) : visible.length === 0 ? (
        <p className="rounded-xl bg-brand-soft/60 px-4 py-4 text-sm text-muted">No batches match your search or filters.</p>
      ) : (
        <ul className="space-y-3">
          {visible.map((b) => {
            const isOpen = open === b.id;
            const timing = [b.scheduleDays.join(", "), b.startTime && b.endTime ? `${formatClock(b.startTime)} - ${formatClock(b.endTime)}` : ""].filter(Boolean).join(" · ");
            return (
              <li key={b.id} className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
                {editing === b.id ? (
                  <BatchForm
                    batch={b}
                    subjects={subjects}
                    onCancel={() => setEditing(null)}
                    onDone={(m) => {
                      setEditing(null);
                      done(m);
                    }}
                  />
                ) : (
                  <>
                    <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-ink">{b.name}</p>
                          <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium capitalize text-brand">{b.status}</span>
                        </div>
                        <p className="text-sm text-muted">{[b.classGrade ? `Class ${b.classGrade}` : null, b.subjectName].filter(Boolean).join(" · ") || "No class or subject set"}</p>
                        <p className="text-sm text-muted">{timing || "No schedule set"}{b.scheduleNotes ? ` · ${b.scheduleNotes}` : ""}</p>
                        <p className="text-sm text-muted">
                          {teacherNamesAvailable
                            ? b.teacherIds.length > 0
                              ? `Teachers: ${b.teacherIds.map(teacherName).join(", ")}`
                              : "No teacher assigned"
                            : `${b.teacherIds.length} teacher${b.teacherIds.length === 1 ? "" : "s"} assigned`}
                          {" · "}
                          {b.enrolledCount} enrolled
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Button type="button" variant="secondary" onClick={() => setOpen(isOpen ? null : b.id)} aria-expanded={isOpen}>
                          Students &amp; teachers <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                        </Button>
                        <Button type="button" variant="secondary" onClick={() => { setEditing(b.id); setCreating(false); }} disabled={busy !== null}>
                          Edit
                        </Button>
                        <Button type="button" variant="ghost" onClick={() => void toggle(b)} disabled={busy !== null}>
                          {b.status === "active" ? "Deactivate" : "Activate"}
                        </Button>
                      </div>
                    </div>
                    {isOpen ? (
                      <BatchDetail batch={b} teachers={teachers} teacherNamesAvailable={teacherNamesAvailable} canAssignTeachers={canAssignTeachers} onChanged={done} />
                    ) : null}
                  </>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
