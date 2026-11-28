"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { KeyRound, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export interface TeacherRow {
  id: string;
  login_id: string;
  full_name: string;
  email: string;
  account_status: string;
  must_change_password: boolean;
  created_at?: string | null;
  active_batches?: number | null;
}

type Revealed = { who: string; loginId: string; password: string };

async function call(url: string, method: string, body?: unknown) {
  const response = await fetch(url, {
    method,
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const data = (await response.json().catch(() => ({}))) as Record<string, unknown> & { error?: string };
  return { ok: response.ok, data };
}

/** Owner-only teacher account management. Every action is re-verified on the server. */
export function TeacherManager({ teachers, loadFailed = false }: { teachers: TeacherRow[]; loadFailed?: boolean }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [revealed, setRevealed] = useState<Revealed | null>(null);
  const [editing, setEditing] = useState<string | null>(null);

  async function run(key: string, action: () => Promise<void>) {
    setBusy(key);
    setError(null);
    setNotice(null);
    try {
      await action();
    } catch {
      setError("Something went wrong. Check your connection and try again.");
    }
    setBusy(null);
  }

  function onCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const data = new FormData(form);
    void run("create", async () => {
      const { ok, data: result } = await call("/api/owner/teachers", "POST", {
        loginId: String(data.get("loginId") ?? ""),
        fullName: String(data.get("fullName") ?? ""),
        email: String(data.get("email") ?? ""),
      });
      if (!ok) return setError(result.error ?? "Could not create the teacher.");
      const teacher = result.teacher as TeacherRow;
      setRevealed({ who: teacher.full_name, loginId: teacher.login_id, password: String(result.temporaryPassword) });
      form.reset();
      setNotice(`Teacher account created for ${teacher.full_name}.`);
      router.refresh();
    });
  }

  function onSave(event: FormEvent<HTMLFormElement>, teacher: TeacherRow) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    void run(`save-${teacher.id}`, async () => {
      const { ok, data: result } = await call(`/api/owner/teachers/${teacher.id}`, "PATCH", {
        loginId: String(data.get("loginId") ?? ""),
        fullName: String(data.get("fullName") ?? ""),
        email: String(data.get("email") ?? ""),
      });
      if (!ok) return setError(result.error ?? "Could not save changes.");
      setEditing(null);
      setNotice(`Saved changes for ${teacher.full_name}.`);
      router.refresh();
    });
  }

  function onToggle(teacher: TeacherRow) {
    const next = teacher.account_status === "active" ? "inactive" : "active";
    if (next === "inactive" && !window.confirm(`Deactivate ${teacher.full_name}? They will be signed out and unable to sign in.`)) return;
    void run(`status-${teacher.id}`, async () => {
      const { ok, data: result } = await call(`/api/owner/teachers/${teacher.id}`, "PATCH", { accountStatus: next });
      if (!ok) return setError(result.error ?? "Could not update the account.");
      setNotice(next === "inactive" ? `${teacher.full_name} was deactivated and can no longer sign in.` : `${teacher.full_name} was reactivated.`);
      router.refresh();
    });
  }

  function onReset(teacher: TeacherRow) {
    if (!window.confirm(`Issue a new temporary password for ${teacher.full_name}? Their current password will stop working.`)) return;
    void run(`reset-${teacher.id}`, async () => {
      const { ok, data: result } = await call(`/api/owner/teachers/${teacher.id}/reset-password`, "POST");
      if (!ok) return setError(result.error ?? "Could not reset the password.");
      setRevealed({ who: teacher.full_name, loginId: teacher.login_id, password: String(result.temporaryPassword) });
      setNotice(`Password reset for ${teacher.full_name}.`);
      router.refresh();
    });
  }

  return (
    <div className="mt-8 space-y-8">
      {revealed ? (
        <div role="status" className="rounded-2xl border border-brass/50 bg-brand-soft p-5 text-ink">
          <p className="flex items-center gap-2 font-semibold">
            <KeyRound className="h-4 w-4 text-brand" aria-hidden="true" /> Temporary password for {revealed.who}
          </p>
          <p className="mt-2 text-sm">
            ID: <span className="font-mono">{revealed.loginId}</span> &nbsp; Password:{" "}
            <span className="font-mono text-base">{revealed.password}</span>
          </p>
          <p className="mt-2 text-sm text-muted">
            Shown only once. Share it privately. The teacher must choose a new password at first sign in.
          </p>
          <div className="mt-3">
            <Button type="button" variant="secondary" onClick={() => setRevealed(null)}>
              I&rsquo;ve noted it, hide
            </Button>
          </div>
        </div>
      ) : null}

      {notice ? (
        <p role="status" className="rounded-xl border border-line bg-brand-soft px-4 py-3 text-sm text-ink">
          {notice}
        </p>
      ) : null}

      {error || loadFailed ? (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <p>{error ?? "We couldn't load the teacher list. Please refresh to try again."}</p>
        </div>
      ) : null}

      <section aria-labelledby="add-teacher">
        <h2 id="add-teacher" className="text-xl font-semibold text-ink">
          Add a teacher
        </h2>
        <form onSubmit={onCreate} className="mt-4 grid gap-4 sm:grid-cols-3" noValidate>
          <Input label="Teacher ID" name="loginId" placeholder="e.g. T-014" disabled={busy !== null} />
          <Input label="Full name" name="fullName" disabled={busy !== null} />
          <Input label="Email (optional)" name="email" type="email" hint="Enables email password reset." disabled={busy !== null} />
          <div className="sm:col-span-3">
            <Button type="submit" disabled={busy !== null}>
              {busy === "create" ? "Creating…" : "Create teacher"}
            </Button>
          </div>
        </form>
      </section>

      <section aria-labelledby="teacher-list">
        <h2 id="teacher-list" className="text-xl font-semibold text-ink">
          Teachers ({teachers.length})
        </h2>
        {teachers.length === 0 ? <p className="mt-3 text-muted">No teacher accounts yet.</p> : null}
        <ul className="mt-4 space-y-3">
          {teachers.map((t) => (
            <li key={t.id} className="rounded-2xl border border-line bg-surface p-4">
              {editing === t.id ? (
                <form onSubmit={(e) => onSave(e, t)} className="grid gap-4 sm:grid-cols-3" noValidate>
                  <Input label="Teacher ID" name="loginId" defaultValue={t.login_id} />
                  <Input label="Full name" name="fullName" defaultValue={t.full_name} />
                  <Input label="Email" name="email" type="email" defaultValue={t.email} hint="Leave blank to keep the current login email." />
                  <div className="flex gap-3 sm:col-span-3">
                    <Button type="submit" disabled={busy !== null}>
                      Save
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                  </div>
                </form>
              ) : (
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <p className="font-semibold text-ink">{t.full_name}</p>
                    <p className="text-sm text-muted">
                      ID <span className="font-mono">{t.login_id}</span> ·{" "}
                      {t.account_status === "active" ? "Active" : "Inactive"}
                      {t.must_change_password ? " · must change password" : ""}
                    </p>
                    <p className="text-sm text-muted">
                      {t.email ? `${t.email} · ` : "No email on file · "}
                      {typeof t.active_batches === "number" ? `${t.active_batches} active ${t.active_batches === 1 ? "batch" : "batches"}` : "Batches unavailable"}
                      {t.created_at ? ` · Added ${new Date(t.created_at).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Kolkata" })}` : ""}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button type="button" variant="secondary" onClick={() => setEditing(t.id)} disabled={busy !== null}>
                      Edit
                    </Button>
                    <Button type="button" variant="secondary" onClick={() => onReset(t)} disabled={busy !== null}>
                      Reset password
                    </Button>
                    <Button type="button" variant="ghost" onClick={() => onToggle(t)} disabled={busy !== null}>
                      {t.account_status === "active" ? "Deactivate" : "Reactivate"}
                    </Button>
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
