import { Inbox, TriangleAlert } from "lucide-react";
import type { ReactNode } from "react";
import { Card } from "@/components/ui/Card";
import { Spinner } from "@/components/ui/Spinner";
import { cn } from "@/lib/cn";

export function PageHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div>
      <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">{title}</h1>
      {description ? <p className="mt-1.5 max-w-2xl text-base leading-relaxed text-muted">{description}</p> : null}
    </div>
  );
}

export function SectionCard({ title, children, className }: { title: string; children: ReactNode; className?: string }) {
  return (
    <Card className={cn("p-5 sm:p-6", className)}>
      <h2 className="text-lg font-semibold text-ink">{title}</h2>
      <div className="mt-4">{children}</div>
    </Card>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="flex items-center gap-2.5 rounded-xl bg-brand-soft/60 px-4 py-3 text-sm text-muted">
      <Inbox className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
      {children}
    </p>
  );
}

export function ErrorNote({ children = "We couldn't load this right now. Please refresh to try again." }: { children?: ReactNode }) {
  return (
    <p role="alert" className="flex items-center gap-2.5 rounded-xl border border-brass/50 bg-brand-soft px-4 py-3 text-sm text-ink">
      <TriangleAlert className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
      {children}
    </p>
  );
}

export function StatusPill({ children }: { children: ReactNode }) {
  return <span className="inline-flex rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-medium capitalize text-brand">{children}</span>;
}

/** Shown by each teacher route's loading.tsx while server data is fetched. */
export function TeacherLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <Spinner label="Loading" />
    </div>
  );
}
