import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { LoginForm } from "@/components/auth/LoginForm";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { OWNER_ROLE, ROLES, getRole, type AccountRole } from "@/config/roles";
import { siteConfig } from "@/config/site";

export function LoginLayout({ roleId }: { roleId: AccountRole }) {
  const role = getRole(roleId);
  const RoleIcon = role.icon;
  const otherRoles = roleId === "owner" ? [] : ROLES.filter((r) => r.id !== roleId);

  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto grid w-full max-w-6xl flex-1 gap-6 px-5 py-8 sm:px-8 sm:py-12 lg:grid-cols-2 lg:items-stretch lg:gap-8 lg:py-16">
        <section className="bg-ruled relative flex flex-col overflow-hidden rounded-3xl border border-line bg-brand-soft p-7 sm:p-10">
          <RoleIcon
            aria-hidden="true"
            className="pointer-events-none absolute -bottom-8 -right-8 h-56 w-56 text-brand/10"
            strokeWidth={1}
          />
          <Link
            href="/"
            className="relative inline-flex w-fit items-center gap-2 rounded-lg text-sm font-medium text-muted hover:text-brand"
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Back to home
          </Link>
          <div className="relative mt-8 flex items-center gap-4 lg:mt-auto">
            <span
              aria-hidden="true"
              className="inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-brand text-brand-soft shadow-lift"
            >
              <RoleIcon className="h-7 w-7" strokeWidth={1.75} />
            </span>
            <div>
              <p className="text-sm font-medium text-muted">{siteConfig.name}</p>
              <h2 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{role.title}</h2>
            </div>
          </div>
          <p className="relative mt-5 max-w-sm text-base leading-relaxed text-muted lg:mb-2">
            {role.description}
          </p>
        </section>

        <section aria-labelledby="login-heading" className="flex flex-col justify-center">
          <div className="relative w-full overflow-hidden rounded-3xl border border-line bg-surface p-7 shadow-card sm:p-10">
            <span aria-hidden="true" className="absolute left-7 top-0 h-1 w-12 rounded-b-full bg-brass sm:left-10" />
            <h1 id="login-heading" className="text-2xl font-semibold tracking-tight text-ink">
              {role.login.heading}
            </h1>
            <p className="mt-2 text-base leading-relaxed text-muted">{role.login.intro}</p>
            <div className="mt-8">
              <LoginForm login={role.login} roleId={roleId} />
            </div>
          </div>
          {roleId === "teacher" || roleId === "parent" ? (
            <p className="mt-6 text-sm leading-relaxed text-muted">
              Institute owner?{" "}
              <Link href={OWNER_ROLE.loginHref} className="rounded font-medium text-brand underline-offset-4 hover:underline">
                Owner Login
              </Link>
            </p>
          ) : null}
          {roleId === "owner" ? (
            <p className="mt-6 text-sm leading-relaxed text-muted">
              <Link href="/teacher/login" className="rounded font-medium text-brand underline-offset-4 hover:underline">
                Back to teacher sign in
              </Link>
            </p>
          ) : null}
          {otherRoles.length > 0 ? (
          <p className="mt-6 text-sm leading-relaxed text-muted">
            Wrong portal?{" "}
            {otherRoles.map((r, index) => (
              <span key={r.id}>
                <Link href={r.loginHref} className="rounded font-medium text-brand underline-offset-4 hover:underline">
                  {r.shortTitle} sign in
                </Link>
                {index < otherRoles.length - 1 ? " or " : ""}
              </span>
            ))}
          </p>
          ) : null}
        </section>
      </main>
      <SiteFooter />
    </div>
  );
}
