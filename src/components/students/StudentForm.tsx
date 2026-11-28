"use client";

import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { api } from "@/lib/batches/client";
import type { BatchOption, Credential, ParentOption } from "@/lib/students/types";

type ParentMode = "none" | "existing" | "new";
interface Candidate {
  id: string;
  loginId: string;
  fullName: string;
}

/** Add-student form: student details, optional login, parent (none / existing / new) and batches. Server validates again. */
export function StudentForm({
  parents,
  batches,
  canLinkParents,
  onDone,
  onCancel,
}: {
  parents: ParentOption[];
  batches: BatchOption[];
  canLinkParents: boolean;
  onDone: (message: string, credentials: Credential[], warnings: string[]) => void;
  onCancel: () => void;
}) {
  const [studentCode, setStudentCode] = useState("");
  const [parentMode, setParentMode] = useState<ParentMode>("none");
  const [parentLoginId, setParentLoginId] = useState("");
  const [parentSearch, setParentSearch] = useState("");
  const [parentId, setParentId] = useState("");
  const [batchIds, setBatchIds] = useState<string[]>([]);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [duplicates, setDuplicates] = useState<Candidate[] | null>(null);
  const [confirmDuplicate, setConfirmDuplicate] = useState(false);

  const q = parentSearch.trim().toLowerCase();
  const matches = parents
    .filter((p) => p.active && (!q || p.fullName.toLowerCase().includes(q) || p.loginId.toLowerCase().includes(q)))
    .slice(0, 50);
  const chosenParent = parents.find((p) => p.id === parentId);

  async function suggest(kind: "student" | "parent") {
    const result = await api<{ id: string }>(`/api/students/next-id?kind=${kind}`, "GET");
    if (!result.ok) return setError(result.error);
    if (kind === "student") setStudentCode(result.data.id);
    else setParentLoginId(result.data.id);
  }

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const fullName = String(form.get("fullName") ?? "").trim();
    if (!studentCode.trim()) return setError("Enter a student ID or use Suggest.");
    if (!fullName) return setError("Enter the student's full name.");
    if (parentMode === "existing" && !parentId) return setError("Choose the parent account to link.");
    if (parentMode === "new" && (!parentLoginId.trim() || !String(form.get("parentName") ?? "").trim())) return setError("Enter the new parent's ID and name.");

    const parent =
      parentMode === "existing"
        ? { mode: "existing", parentId, relationship: String(form.get("relationship") ?? "") }
        : parentMode === "new"
          ? { mode: "new", loginId: parentLoginId.trim(), fullName: String(form.get("parentName") ?? ""), email: String(form.get("parentEmail") ?? ""), relationship: String(form.get("relationship") ?? ""), confirmDuplicate }
          : { mode: "none" };

    setPending(true);
    setError(null);
    const result = await api<{ credentials?: Credential[]; warnings?: string[]; code?: string; candidates?: Candidate[] }>("/api/students", "POST", {
      studentCode: studentCode.trim(),
      fullName,
      classGrade: String(form.get("classGrade") ?? ""),
      status: String(form.get("status") ?? "active"),
      createLogin: form.get("createLogin") === "on",
      parent,
      batchIds,
    });
    setPending(false);
    if (!result.ok) {
      setError(result.error);
      // The API returns candidates with duplicate_parent; api() only surfaces the message, so refetch-free detection:
      if (/parent account with this name already exists/i.test(result.error)) setDuplicates([]);
      return;
    }
    onDone(`Student ${fullName} saved.`, result.data.credentials ?? [], result.data.warnings ?? []);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Input label="Student ID" name="studentCode" value={studentCode} onChange={(e) => setStudentCode(e.target.value)} placeholder="e.g. STU-0001" maxLength={32} disabled={pending} />
        <button type="button" onClick={() => void suggest("student")} className="rounded text-sm font-medium text-brand underline-offset-4 hover:underline">
          Suggest next ID
        </button>
      </div>
      <Input label="Student full name" name="fullName" maxLength={120} disabled={pending} />
      <Input label="Class or grade" name="classGrade" placeholder="e.g. 9" maxLength={60} disabled={pending} />
      <Select label="Status" name="status" defaultValue="active" disabled={pending}>
        <option value="active">Active</option>
        <option value="inactive">Inactive</option>
      </Select>
      <label className="flex items-center gap-3 text-sm text-ink sm:col-span-2">
        <input type="checkbox" name="createLogin" defaultChecked disabled={pending} />
        Create a student login now (login ID = student ID, temporary password shown once)
      </label>

      <fieldset className="rounded-2xl border border-line p-4 sm:col-span-2">
        <legend className="px-1 text-sm font-semibold text-ink">Parent account</legend>
        {!canLinkParents ? (
          <p className="text-sm text-muted">Only the owner can link parent accounts. Save the student now; the owner can link a parent afterwards.</p>
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap gap-2">
              {(["none", "existing", "new"] as const).map((mode) => (
                <label key={mode} className={`cursor-pointer rounded-lg border px-3 py-2 text-sm font-medium ${parentMode === mode ? "border-brand bg-brand-soft text-brand" : "border-line text-muted"}`}>
                  <input type="radio" name="parentMode" className="sr-only" checked={parentMode === mode} onChange={() => { setParentMode(mode); setError(null); }} />
                  {mode === "none" ? "No parent yet" : mode === "existing" ? "Link existing parent" : "Create new parent"}
                </label>
              ))}
            </div>

            {parentMode === "existing" ? (
              <div className="space-y-3">
                <Input label="Search parents" value={parentSearch} onChange={(e) => { setParentSearch(e.target.value); setParentId(""); }} placeholder="Name or parent ID" />
                <Select label="Parent account" value={parentId} onChange={(e) => setParentId(e.target.value)}>
                  <option value="">{matches.length === 0 ? "No matching active parents" : "Choose a parent"}</option>
                  {matches.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.fullName} ({p.loginId})
                    </option>
                  ))}
                </Select>
                {chosenParent ? (
                  <p className="rounded-xl bg-brand-soft px-4 py-3 text-sm text-ink">
                    This student will be linked to <strong>{chosenParent.fullName}</strong> (parent ID <span className="font-mono">{chosenParent.loginId}</span>).
                  </p>
                ) : null}
              </div>
            ) : null}

            {parentMode === "new" ? (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <Input label="Parent ID" value={parentLoginId} onChange={(e) => setParentLoginId(e.target.value)} placeholder="e.g. PAR-0001" maxLength={32} disabled={pending} />
                  <button type="button" onClick={() => void suggest("parent")} className="rounded text-sm font-medium text-brand underline-offset-4 hover:underline">
                    Suggest next ID
                  </button>
                </div>
                <Input label="Parent full name" name="parentName" maxLength={120} disabled={pending} />
                <Input label="Parent email (optional)" name="parentEmail" type="email" hint="Only used for email password reset. It is not a sign-in credential." disabled={pending} />
                {duplicates ? (
                  <label className="flex items-start gap-3 rounded-xl border border-brass/50 bg-brand-soft p-3 text-sm text-ink sm:col-span-2">
                    <input type="checkbox" className="mt-1" checked={confirmDuplicate} onChange={(e) => setConfirmDuplicate(e.target.checked)} />
                    A parent with this name already exists. Tick to create a separate account anyway, or switch to &ldquo;Link existing parent&rdquo; to avoid duplicates.
                  </label>
                ) : null}
              </div>
            ) : null}

            {parentMode !== "none" ? <Input label="Relationship (optional)" name="relationship" placeholder="e.g. Mother" maxLength={60} disabled={pending} /> : null}
          </div>
        )}
      </fieldset>

      <fieldset className="sm:col-span-2">
        <legend className="text-sm font-medium text-ink">Batches (optional)</legend>
        {batches.length === 0 ? (
          <p className="mt-2 text-sm text-muted">No active batches exist yet. Create batches first, or enrol later.</p>
        ) : (
          <div className="mt-2 flex flex-wrap gap-2">
            {batches.map((b) => {
              const checked = batchIds.includes(b.id);
              return (
                <label key={b.id} className={`cursor-pointer rounded-lg border px-3 py-2 text-sm font-medium ${checked ? "border-brand bg-brand-soft text-brand" : "border-line bg-surface text-muted"}`}>
                  <input type="checkbox" className="sr-only" checked={checked} disabled={pending} onChange={() => setBatchIds((cur) => (checked ? cur.filter((id) => id !== b.id) : [...cur, b.id]))} />
                  {b.name}
                </label>
              );
            })}
          </div>
        )}
      </fieldset>

      {error ? (
        <p role="alert" className="rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink sm:col-span-2">
          {error}
        </p>
      ) : null}
      <div className="flex gap-3 sm:col-span-2">
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save student"}
        </Button>
        <Button type="button" variant="ghost" onClick={onCancel} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
