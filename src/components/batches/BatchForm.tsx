"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { api, toTimeInput } from "@/lib/batches/client";
import { BATCH_STATUSES, WEEKDAYS, type BatchRow, type SubjectOption } from "@/lib/batches/types";

/** Create (no `batch`) or edit a batch. The server validates again and RLS has the final say. */
export function BatchForm({
  batch,
  subjects,
  onDone,
  onCancel,
}: {
  batch?: BatchRow;
  subjects: SubjectOption[];
  onDone: (message: string) => void;
  onCancel: () => void;
}) {
  const [days, setDays] = useState<string[]>(batch?.scheduleDays ?? []);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const payload = {
      name: String(form.get("name") ?? ""),
      classGrade: String(form.get("classGrade") ?? ""),
      subjectId: String(form.get("subjectId") ?? ""),
      scheduleDays: days,
      startTime: String(form.get("startTime") ?? ""),
      endTime: String(form.get("endTime") ?? ""),
      scheduleNotes: String(form.get("scheduleNotes") ?? ""),
      status: String(form.get("status") ?? "active"),
    };

    // Quick feedback only; the server repeats every check.
    if (!payload.name.trim()) return setError("Enter a batch name.");
    if (Boolean(payload.startTime) !== Boolean(payload.endTime)) return setError("Enter both a start time and an end time, or leave both empty.");
    if (payload.startTime && payload.endTime <= payload.startTime) return setError("End time must be after start time.");

    setPending(true);
    setError(null);
    const result = batch ? await api(`/api/batches/${batch.id}`, "PATCH", payload) : await api("/api/batches", "POST", payload);
    setPending(false);
    if (!result.ok) return setError(result.error);
    onDone(batch ? `Saved changes to ${payload.name.trim()}.` : `Batch ${payload.name.trim()} created.`);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <Input label="Batch name" name="name" defaultValue={batch?.name} placeholder="e.g. Class 10 Maths - Morning" maxLength={120} disabled={pending} />
      <Input label="Class or grade" name="classGrade" defaultValue={batch?.classGrade ?? ""} placeholder="e.g. 10" maxLength={60} disabled={pending} />
      <Select label="Subject" name="subjectId" defaultValue={batch?.subjectId ?? ""} disabled={pending} hint={subjects.length === 0 ? "No subjects exist yet. The owner adds subjects." : undefined}>
        <option value="">No subject</option>
        {subjects.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </Select>
      <Select label="Status" name="status" defaultValue={batch?.status ?? "active"} disabled={pending}>
        {BATCH_STATUSES.map((s) => (
          <option key={s} value={s}>
            {s[0].toUpperCase() + s.slice(1)}
          </option>
        ))}
      </Select>

      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium text-ink">Schedule days</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {WEEKDAYS.map((day) => {
            const checked = days.includes(day);
            return (
              <label
                key={day}
                className={`cursor-pointer rounded-lg border px-3 py-2 text-sm font-medium ${checked ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-muted"}`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  disabled={pending}
                  onChange={() => setDays((current) => (checked ? current.filter((d) => d !== day) : [...current, day]))}
                />
                {day}
              </label>
            );
          })}
        </div>
      </fieldset>

      <Input label="Start time" name="startTime" type="time" defaultValue={toTimeInput(batch?.startTime ?? null)} disabled={pending} />
      <Input label="End time" name="endTime" type="time" defaultValue={toTimeInput(batch?.endTime ?? null)} disabled={pending} />
      <div className="sm:col-span-2">
        <Input label="Schedule notes (optional)" name="scheduleNotes" defaultValue={batch?.scheduleNotes ?? ""} maxLength={500} disabled={pending} />
      </div>

      {error ? (
        <p role="alert" className="rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink sm:col-span-2">
          {error}
        </p>
      ) : null}
      <div className="flex gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : batch ? "Save changes" : "Create batch"}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
