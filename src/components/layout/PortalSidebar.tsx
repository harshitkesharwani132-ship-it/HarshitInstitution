"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, type LucideIcon } from "lucide-react";
import { Logo } from "@/components/ui/Logo";
import { cn } from "@/lib/cn";

export interface SidebarItem {
  label: string;
  href: string;
  icon: LucideIcon;
}

/**
 * Shared sidebar for every portal dashboard (built in later phases).
 * Fixed on desktop, slide-over drawer on tablet and mobile.
 */
export function PortalSidebar({ portalName, items }: { portalName: string; items: SidebarItem[] }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  const nav = (
    <nav aria-label={`${portalName} navigation`} className="flex-1 space-y-1 px-3 py-4">
      {items.map(({ label, href, icon: Icon }) => {
        const active = pathname === href || pathname.startsWith(`${href}/`);
        return (
          <Link
            key={href}
            href={href}
            onClick={() => setOpen(false)}
            aria-current={active ? "page" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors",
              active ? "bg-brand-soft text-brand" : "text-muted hover:bg-brand-soft/60 hover:text-ink",
            )}
          >
            <Icon className="h-5 w-5" strokeWidth={1.75} />
            {label}
          </Link>
        );
      })}
    </nav>
  );

  return (
    <>
      <div className="flex h-16 items-center justify-between border-b border-line bg-surface px-5 lg:hidden">
        <Logo />
        <button
          type="button"
          aria-label="Open navigation"
          onClick={() => setOpen(true)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg hover:bg-brand-soft"
        >
          <Menu className="h-5 w-5" />
        </button>
      </div>

      {open ? (
        <div className="fixed inset-0 z-50 lg:hidden">
          <button
            type="button"
            aria-label="Close navigation"
            className="absolute inset-0 bg-ink/40"
            onClick={() => setOpen(false)}
          />
          <aside className="relative flex h-full w-72 max-w-[85%] flex-col bg-surface shadow-card">
            <div className="flex h-16 items-center justify-between border-b border-line px-5">
              <span className="font-semibold text-ink">{portalName}</span>
              <button
                type="button"
                aria-label="Close navigation"
                onClick={() => setOpen(false)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-brand-soft"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {nav}
          </aside>
        </div>
      ) : null}

      <aside className="hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-surface lg:sticky lg:top-0 lg:flex">
        <div className="flex h-16 items-center border-b border-line px-5">
          <Logo />
        </div>
        <p className="px-6 pt-5 text-sm font-semibold text-ink">{portalName}</p>
        {nav}
      </aside>
    </>
  );
}
