"use client";

import { KeyRound } from "lucide-react";
import { Button } from "@/components/ui/Button";
import type { Credential } from "@/lib/students/types";

/** One-time display of temporary passwords. Held only in component state; never stored or re-fetchable. */
export function CredentialPanel({ credentials, onDismiss }: { credentials: Credential[]; onDismiss: () => void }) {
  if (credentials.length === 0) return null;
  return (
    <div role="status" className="rounded-2xl border border-brass/50 bg-brand-soft p-5 text-ink">
      <p className="flex items-center gap-2 font-semibold">
        <KeyRound className="h-4 w-4 text-brand" aria-hidden="true" /> Temporary password{credentials.length > 1 ? "s" : ""}
      </p>
      <ul className="mt-3 space-y-2 text-sm">
        {credentials.map((c) => (
          <li key={c.loginId}>
            <span className="capitalize">{c.role}</span> {c.fullName}: ID <span className="font-mono">{c.loginId}</span> &nbsp; Password{" "}
            <span className="font-mono text-base">{c.temporaryPassword}</span>
          </li>
        ))}
      </ul>
      <p className="mt-3 text-sm text-muted">Shown only once. Share privately. Each person must choose a new password at first sign in.</p>
      <div className="mt-3">
        <Button type="button" variant="secondary" onClick={onDismiss}>
          I&rsquo;ve noted it, hide
        </Button>
      </div>
    </div>
  );
}
