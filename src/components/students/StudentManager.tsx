"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ChevronDown, Plus, Search } from "lucide-react";
import { CredentialPanel } from "@/components/students/CredentialPanel";
import { StudentDetail } from "@/components/students/StudentDetail";
import { StudentForm } from "@/components/students/StudentForm";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { BatchOption, Credential, ParentOption, StudentRow } from "@/lib/students/types";

export function StudentManager({
  students,
  parents,
  batches,
  canLinkParents,
}: {
  students: StudentRow[];
  parents: ParentOption[];
  batches: BatchOption[];
  canLinkParents: boolean;
}) {
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const [creating, setCreating] = useState(false);
  const [open, setOpen] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);
  const [credentials, setCredentials] = useState<Credential[]>([]);

  const visible = useMemo(() => {
    const q = query.trim().toLowerCase();
    return students.filter((s) => {
      if (status !== "all" && s.status !== status) return false;
      if (!q) return true;
      return [s.fullName, s.studentCode, s.classGrade, ...s.parents.flatMap((p) => [p.fullName, p.loginId]), ...s.batches.map((b) => b.name)]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [students, query, status]);

  function done(message: string, creds: Credential[] = [], warn: string[] = []) {
    setNotice(message);
    setWarnings(warn);
    if (creds.length > 0) setCredentials(creds);
    router.refresh();
  }

  return (
    <div className="mt-6 space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="relative flex-1">
          <label htmlFor="student-search" className="sr-only">
            Search students
          </label>
          <Search className="pointer-events-none absolute left-3.5 top-3.5 h-5 w-5 text-muted" aria-hidden="true" />
          <input
            id="student-search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by name, student ID, class, parent or batch"
            className="h-12 w-full rounded-xl border border-line bg-surface pl-11 pr-4 text-base text-ink placeholder:text-muted focus:border-brand"
          />
        </div>
        <select aria-label="Filter by status" value={status} onChange={(e) => setStatus(e.target.value)} className="h-12 rounded-xl border border-line bg-surface px-3 text-base text-ink focus:border-brand">
          <option value="all">All statuses</option>
          <option value="active">Active</option>
          <option value="inactive">Inactive</option>
          <option value="graduated">Graduated</option>
        </select>
        <Button type="button" onClick={() => setCreating((v) => !v)}>
          <Plus className="h-4 w-4" aria-hidden="true" /> Add student
        </Button>
      </div>

      <CredentialPanel credentials={credentials} onDismiss={() => setCredentials([])} />
      {notice ? (
        <p role="status" className="rounded-xl border border-line bg-brand-soft px-4 py-3 text-sm text-ink">
          {notice}
        </p>
      ) : null}
      {warnings.map((w) => (
        <p key={w} role="alert" className="rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink">
          {w}
        </p>
      ))}

      {creating ? (
        <Card className="p-5 sm:p-6">
          <h2 className="mb-4 text-lg font-semibold text-ink">Add student</h2>
          <StudentForm
            parents={parents}
            batches={batches}
            canLinkParents={canLinkParents}
            onCancel={() => setCreating(false)}
            onDone={(m, c, w) => {
              setCreating(false);
              done(m, c, w);
            }}
          />
        </Card>
      ) : null}

      {students.length === 0 ? (
        <p className="rounded-xl bg-brand-soft/60 px-4 py-4 text-sm text-muted">No students have been added yet. Use &ldquo;Add student&rdquo; to register the first one.</p>
      ) : visible.length === 0 ? (
        <p className="rounded-xl bg-brand-soft/60 px-4 py-4 text-sm text-muted">No students match your search or filter.</p>
      ) : (
        <ul className="space-y-3">
          {visible.map((s) => {
            const isOpen = open === s.id;
            return (
              <li key={s.id} className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5">
                <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-ink">{s.fullName}</p>
                      <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium capitalize text-brand">{s.status}</span>
                    </div>
                    <p className="text-sm text-muted">
                      <span className="font-mono">{s.studentCode}</span>
                      {s.classGrade ? ` · Class ${s.classGrade}` : ""}
                      {s.hasLogin ? "" : " · no login yet"}
                    </p>
                    <p className="text-sm text-muted">{s.parents.length > 0 ? `Parent: ${s.parents.map((p) => `${p.fullName} (${p.loginId})`).join(", ")}` : "No parent linked"}</p>
                    <p className="text-sm text-muted">{s.batches.length > 0 ? `Batches: ${s.batches.map((b) => b.name).join(", ")}` : "Not enrolled in any batch"}</p>
                  </div>
                  <Button type="button" variant="secondary" onClick={() => setOpen(isOpen ? null : s.id)} aria-expanded={isOpen}>
                    Details <ChevronDown className={`h-4 w-4 transition-transform ${isOpen ? "rotate-180" : ""}`} aria-hidden="true" />
                  </Button>
                </div>
                {isOpen ? <StudentDetail student={s} parents={parents} batches={batches} canLinkParents={canLinkParents} onChanged={done} /> : null}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
