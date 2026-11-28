"use client";

import { useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { CircleCheck, TriangleAlert } from "lucide-react";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Spinner } from "@/components/ui/Spinner";
import { createClient } from "@/lib/supabase/client";

const MIN_LENGTH = 8;

/** "reset": arrived from an email link. "required": a temporary password was used and must be replaced. */
type Phase = "checking" | "ready" | "invalid" | "done";

export function ResetPasswordForm({ mode = "reset" }: { mode?: "reset" | "required" }) {
  const router = useRouter();
  const [phase, setPhase] = useState<Phase>("checking");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const supabase = createClient();
    if (!supabase) {
      setPhase("invalid");
      return;
    }
    supabase.auth
      .getUser()
      .then(({ data }) => setPhase(data.user ? "ready" : "invalid"))
      .catch(() => setPhase("invalid"));
  }, []);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") ?? "");
    const confirm = String(form.get("confirm") ?? "");

    if (password.length < MIN_LENGTH) {
      setError(`Use at least ${MIN_LENGTH} characters.`);
      return;
    }
    if (password !== confirm) {
      setError("The two passwords don't match.");
      return;
    }
    const supabase = createClient();
    if (!supabase) {
      setError("Password reset is not available because the portal is not connected.");
      return;
    }

    setPending(true);
    setError(null);
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; redirectTo?: string };
      if (!response.ok || !result.ok) {
        setError(result.error ?? "We couldn't update your password. Please try again.");
        setPending(false);
        return;
      }
      if (mode === "required") {
        router.replace(result.redirectTo ?? "/");
        router.refresh();
        return;
      }
      await supabase.auth.signOut();
      setPhase("done");
    } catch {
      setError("Something went wrong. Check your connection and try again.");
      setPending(false);
    }
  }

  if (phase === "checking") {
    return (
      <div className="flex justify-center py-6">
        <Spinner label="Checking your reset link" />
      </div>
    );
  }

  if (phase === "invalid") {
    return (
      <div className="space-y-5">
        <p className="text-base text-muted">This reset link is invalid or has expired.</p>
        <ButtonLink href="/forgot-password">Request a new link</ButtonLink>
      </div>
    );
  }

  if (phase === "done") {
    return (
      <div className="space-y-6">
        <div role="status" className="flex items-start gap-3 rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink">
          <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <p>Your password has been updated. Sign in again with your new password.</p>
        </div>
        <Link href="/" className="inline-block rounded font-medium text-brand underline-offset-4 hover:underline">
          Go to the homepage and choose your portal
        </Link>
      </div>
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Input
        label="New password"
        name="password"
        type="password"
        autoComplete="new-password"
        hint={`At least ${MIN_LENGTH} characters.`}
        disabled={pending}
      />
      <Input label="Confirm new password" name="confirm" type="password" autoComplete="new-password" disabled={pending} />
      <Button type="submit" size="lg" fullWidth disabled={pending}>
        {pending ? "Saving…" : "Update password"}
      </Button>
      {error ? (
        <div role="alert" className="flex items-start gap-3 rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink">
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : null}
    </form>
  );
}
