"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";

export function ForgotPasswordForm({ backHref, linkExpired }: { backHref: string; linkExpired: boolean }) {
  const [pending, setPending] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(
    linkExpired ? "That reset link is invalid or has expired. Request a new one below." : null,
  );

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const loginId = String(new FormData(event.currentTarget).get("loginId") ?? "").trim();
    if (!loginId) {
      setError("Enter your ID.");
      return;
    }
    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/forgot-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId }),
      });
      if (response.ok) setSent(true);
      else setError("Password reset is not available right now. Please contact the institute.");
    } catch {
      setError("Something went wrong. Check your connection and try again.");
    }
    setPending(false);
  }

  if (sent) {
    return (
      <div className="space-y-6">
        <div role="status" className="flex items-start gap-3 rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink">
          <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <p>
            If that ID has a recovery email, a reset link is on its way (open it in this same browser). If you don&rsquo;t receive
            one, ask the institute for a temporary password.
          </p>
        </div>
        <Link href={backHref} className="inline-block rounded font-medium text-brand underline-offset-4 hover:underline">
          Back to sign in
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Input label="Your ID" name="loginId" type="text" autoComplete="username" placeholder="Enter your institute ID" disabled={pending} />
      <Button type="submit" size="lg" fullWidth disabled={pending}>
        {pending ? "Sending…" : "Send reset link"}
      </Button>
      {error ? (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : null}
      <Link href={backHref} className="inline-block rounded text-sm font-medium text-brand underline-offset-4 hover:underline">
        Back to sign in
      </Link>
    </form>
  );
}
