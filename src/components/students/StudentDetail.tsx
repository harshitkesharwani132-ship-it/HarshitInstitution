"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { api } from "@/lib/batches/client";
import type { BatchOption, Credential, ParentOption, StudentRow } from "@/lib/students/types";

/** Edit a student, manage their login, parents and batches. Every action goes through a server route. */
export function StudentDetail({
  student,
  parents,
  batches,
  canLinkParents,
  onChanged,
}: {
  student: StudentRow;
  parents: ParentOption[];
  batches: BatchOption[];
  canLinkParents: boolean;
  onChanged: (message: string, credentials?: Credential[]) => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addMode, setAddMode] = useState<"existing" | "new" | null>(null);
  const [parentId, setParentId] = useState("");
  const [newParent, setNewParent] = useState({ loginId: "", fullName: "", email: "", relationship: "" });
  const [batchId, setBatchId] = useState("");

  async function run<T>(action: () => Promise<{ ok: true; data: T } | { ok: false; error: string }>, after: (data: T) => void) {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await action();
    setBusy(false);
    if (!result.ok) return setError(result.error);
    after(result.data);
  }

  function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const fullName = String(form.get("fullName") ?? "").trim();
    if (!fullName) return setError("Enter the student's full name.");
    const status = String(form.get("status"));
    if (status !== "active" && student.status === "active" && student.hasLogin && !window.confirm(`Set ${student.fullName} to ${status}? Their login will stop working. Attendance and enrolment history are kept.`)) return;
    void run(
      () => api(`/api/students/${student.id}`, "PATCH", { fullName, classGrade: String(form.get("classGrade") ?? ""), status }),
      () => onChanged(`Saved changes for ${fullName}.`),
    );
  }

  const resetPassword = (accountId: string, who: string) => {
    if (!window.confirm(`Reset the password for ${who}? Their current password stops working and they must choose a new one at next sign in.`)) return;
    void run(
      () => api<{ credential: Credential }>(`/api/accounts/${accountId}/reset-password`, "POST", {}),
      (d) => onChanged(`Password reset for ${who}.`, [d.credential]),
    );
  };

  const linkedIds = new Set(student.parents.map((p) => p.id));
  const linkable = parents.filter((p) => p.active && !linkedIds.has(p.id));
  const enrolledIds = new Set(student.batches.map((b) => b.id));
  const enrollable = batches.filter((b) => !enrolledIds.has(b.id));
  const chosenParent = parents.find((p) => p.id === parentId);

  return (
    <div className="mt-4 space-y-6 border-t border-line pt-4">
      {error ? (
        <p role="alert" className="rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink">
          {error}
        </p>
      ) : null}

      <form onSubmit={save} noValidate className="grid gap-4 sm:grid-cols-3">
        <Input label="Full name" name="fullName" defaultValue={student.fullName} maxLength={120} disabled={busy} />
        <Input label="Class or grade" name="classGrade" defaultValue={student.classGrade ?? ""} maxLength={60} disabled={busy} />
        <Select label="Status" name="status" defaultValue={student.status} disabled={busy}>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="graduated">Graduated</option>
        </Select>
        <p className="text-sm text-muted sm:col-span-3">
          Student ID <span className="font-mono text-ink">{student.studentCode}</span> can&rsquo;t be changed because it is the student&rsquo;s login ID.
        </p>
        <div className="sm:col-span-3">
          <Button type="submit" disabled={busy}>
            Save changes
          </Button>
        </div>
      </form>

      <section aria-label="Student login">
        <h3 className="font-semibold text-ink">Student login</h3>
        {student.hasLogin ? (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted">
            <span>{student.loginActive ? "Login active" : "Login inactive"}</span>
            <Button type="button" variant="secondary" disabled={busy || !student.loginActive} onClick={() => resetPassword(student.id, student.fullName)}>
              Reset password
            </Button>
          </div>
        ) : (
          <div className="mt-2 flex flex-wrap items-center gap-3 text-sm text-muted">
            <span>No login yet.</span>
            <Button
              type="button"
              variant="secondary"
              disabled={busy || student.status !== "active"}
              onClick={() =>
                void run(
                  () => api<{ credential: Credential }>(`/api/students/${student.id}/account`, "POST", {}),
                  (d) => onChanged(`Login created for ${student.fullName}.`, [d.credential]),
                )
              }
            >
              Create login
            </Button>
          </div>
        )}
      </section>

      <section aria-label="Parents">
        <h3 className="font-semibold text-ink">Parents</h3>
        {student.parents.length === 0 ? <p className="mt-2 text-sm text-muted">No parent is linked.</p> : null}
        <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-surface">
          {student.parents.map((p) => (
            <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5 text-sm">
              <span>
                <span className="font-medium text-ink">{p.fullName}</span> <span className="font-mono text-muted">{p.loginId}</span>
                {p.relationship ? <span className="text-muted"> · {p.relationship}</span> : null}
                {!p.active ? <span className="text-muted"> · inactive</span> : null}
              </span>
              <span className="flex gap-2">
                <Button type="button" variant="secondary" disabled={busy || !p.active} onClick={() => resetPassword(p.id, p.fullName)}>
                  Reset password
                </Button>
                {canLinkParents ? (
                  <Button
                    type="button"
                    variant="ghost"
                    disabled={busy}
                    onClick={() => {
                      if (!window.confirm(`Unlink ${p.fullName} from ${student.fullName}? Both accounts are kept.`)) return;
                      void run(() => api(`/api/students/${student.id}/parents/${p.id}/unlink`, "POST", {}), () => onChanged(`${p.fullName} was unlinked.`));
                    }}
                  >
                    Unlink
                  </Button>
                ) : null}
              </span>
            </li>
          ))}
        </ul>

        {canLinkParents ? (
          <div className="mt-3 space-y-3">
            <div className="flex gap-2">
              <Button type="button" variant="secondary" onClick={() => setAddMode(addMode === "existing" ? null : "existing")}>
                Link existing parent
              </Button>
              <Button type="button" variant="secondary" onClick={() => setAddMode(addMode === "new" ? null : "new")}>
                Create new parent
              </Button>
            </div>
            {addMode === "existing" ? (
              <div className="space-y-3">
                <Select label="Parent account" value={parentId} onChange={(e) => setParentId(e.target.value)}>
                  <option value="">{linkable.length === 0 ? "No other active parents" : "Choose a parent"}</option>
                  {linkable.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.loginId})
                    </option>
                  ))}
                </Select>
                {chosenParent ? (
                  <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-ink">
                    Will link <strong>{student.fullName}</strong> to <strong>{chosenParent.fullName}</strong> (<span className="font-mono">{chosenParent.loginId}</span>).
                  </p>
                ) : null}
                <Button
                  type="button"
                  disabled={busy || !parentId}
                  onClick={() =>
                    void run(
                      () => api(`/api/students/${student.id}/parents`, "POST", { mode: "existing", parentId }),
                      () => {
                        setAddMode(null);
                        setParentId("");
                        onChanged(`Parent linked to ${student.fullName}.`);
                      },
                    )
                  }
                >
                  Link parent
                </Button>
              </div>
            ) : null}
            {addMode === "new" ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <Input label="Parent ID" value={newParent.loginId} onChange={(e) => setNewParent({ ...newParent, loginId: e.target.value })} placeholder="e.g. PAR-0001" maxLength={32} />
                <Input label="Parent full name" value={newParent.fullName} onChange={(e) => setNewParent({ ...newParent, fullName: e.target.value })} maxLength={120} />
                <Input label="Email (optional)" type="email" value={newParent.email} onChange={(e) => setNewParent({ ...newParent, email: e.target.value })} hint="Not a sign-in credential." />
                <Input label="Relationship (optional)" value={newParent.relationship} onChange={(e) => setNewParent({ ...newParent, relationship: e.target.value })} maxLength={60} />
                <div className="sm:col-span-2">
                  <Button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void run(
                        () => api<{ credential?: Credential }>(`/api/students/${student.id}/parents`, "POST", { mode: "new", ...newParent }),
                        (d) => {
                          setAddMode(null);
                          setNewParent({ loginId: "", fullName: "", email: "", relationship: "" });
                          onChanged(`Parent account created and linked to ${student.fullName}.`, d.credential ? [d.credential] : []);
                        },
                      )
                    }
                  >
                    Create and link parent
                  </Button>
                </div>
              </div>
            ) : null}
          </div>
        ) : (
          <p className="mt-2 text-xs text-muted">Only the owner can add or remove parent links.</p>
        )}
      </section>

      <section aria-label="Batches">
        <h3 className="font-semibold text-ink">Batches</h3>
        {student.batches.length === 0 ? <p className="mt-2 text-sm text-muted">Not enrolled in any batch.</p> : null}
        <ul className="mt-2 divide-y divide-line rounded-xl border border-line bg-surface">
          {student.batches.map((b) => (
            <li key={b.id} className="flex items-center justify-between gap-3 px-3 py-2.5 text-sm">
              <span className="font-medium text-ink">{b.name}</span>
              <Button
                type="button"
                variant="ghost"
                disabled={busy}
                onClick={() => {
                  if (!window.confirm(`Remove ${student.fullName} from ${b.name}? Their record and history are kept.`)) return;
                  void run(() => api(`/api/batches/${b.id}/students/${student.id}/remove`, "POST", {}), () => onChanged(`${student.fullName} was removed from ${b.name}.`));
                }}
              >
                Remove
              </Button>
            </li>
          ))}
        </ul>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row">
          <select aria-label="Choose batch" value={batchId} onChange={(e) => setBatchId(e.target.value)} className="h-11 w-full rounded-xl border border-line bg-surface px-3 text-base text-ink focus:border-brand">
            <option value="">{enrollable.length === 0 ? "No other active batches" : "Choose a batch"}</option>
            {enrollable.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
          <Button
            type="button"
            disabled={busy || !batchId || student.status !== "active"}
            onClick={() =>
              void run(
                () => api(`/api/batches/${batchId}/students`, "POST", { studentId: student.id }),
                () => {
                  setBatchId("");
                  onChanged(`${student.fullName} was enrolled.`);
                },
              )
            }
          >
            Enrol
          </Button>
        </div>
      </section>
    </div>
  );
}
