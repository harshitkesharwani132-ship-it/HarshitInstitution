import type { ReactNode } from "react";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";

/** Centered card layout shared by the forgot / reset password pages. */
export function AuthCard({ title, intro, children }: { title: string; intro?: string; children: ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col">
      <SiteHeader />
      <main className="mx-auto flex w-full max-w-xl flex-1 items-center px-5 py-10 sm:px-8">
        <div className="relative w-full overflow-hidden rounded-3xl border border-line bg-surface p-7 shadow-card sm:p-10">
          <span aria-hidden="true" className="absolute left-7 top-0 h-1 w-12 rounded-b-full bg-brass sm:left-10" />
          <h1 className="text-2xl font-semibold tracking-tight text-ink">{title}</h1>
          {intro ? <p className="mt-2 text-base leading-relaxed text-muted">{intro}</p> : null}
          <div className="mt-8">{children}</div>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
