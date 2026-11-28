"use client";

import { useState, type FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { dashboardHref, type AccountRole, type RoleConfig } from "@/config/roles";

/**
 * Institute ID + password sign in. The browser only sends the ID and password to /api/auth/login;
 * the server maps the ID to the Supabase Auth account, signs in, and verifies role and status.
 * The dashboard pages re-check everything on the server.
 */
export function LoginForm({ login, roleId }: { login: RoleConfig["login"]; roleId: AccountRole }) {
  const router = useRouter();
  const [showPassword, setShowPassword] = useState(false);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (pending) return;

    const form = new FormData(event.currentTarget);
    const loginId = String(form.get("loginId") ?? "").trim();
    const password = String(form.get("password") ?? "");

    if (!loginId || !password) {
      setError("Enter your ID and password.");
      return;
    }

    setPending(true);
    setError(null);

    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ loginId, password, role: roleId }),
      });
      const result = (await response.json().catch(() => ({}))) as { ok?: boolean; error?: string; redirectTo?: string };

      if (!response.ok || !result.ok) {
        setError(result.error ?? "We couldn't sign you in. Please try again.");
        setPending(false);
        return;
      }

      router.replace(result.redirectTo ?? dashboardHref(roleId));
      router.refresh();
    } catch {
      setError("Something went wrong. Check your connection and try again.");
      setPending(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5" noValidate>
      <Input
        label={login.identifierLabel}
        name="loginId"
        type={login.identifierType}
        autoComplete={login.autoComplete}
        placeholder={login.identifierPlaceholder}
        disabled={pending}
      />

      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-3">
          <label htmlFor="password" className="block text-sm font-medium text-ink">
            Password
          </label>
          <Link
            href={`/forgot-password?role=${roleId}`}
            className="rounded text-sm font-medium text-brand underline-offset-4 hover:underline"
          >
            Forgot password?
          </Link>
        </div>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={showPassword ? "text" : "password"}
            autoComplete="current-password"
            placeholder="Enter your password"
            disabled={pending}
            className="h-12 w-full rounded-xl border border-line bg-surface pl-4 pr-12 text-base text-ink placeholder:text-muted transition-colors focus:border-brand"
          />
          <button
            type="button"
            onClick={() => setShowPassword((value) => !value)}
            aria-label={showPassword ? "Hide password" : "Show password"}
            className="absolute right-1.5 top-1.5 inline-flex h-9 w-9 items-center justify-center rounded-lg text-muted hover:bg-brand-soft hover:text-brand"
          >
            {showPassword ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <Button type="submit" size="lg" fullWidth disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </Button>

      {error ? (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink"
        >
          <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
          <p>{error}</p>
        </div>
      ) : null}
    </form>
  );
}
