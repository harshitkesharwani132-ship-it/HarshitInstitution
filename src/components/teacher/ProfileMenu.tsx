"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronDown } from "lucide-react";
import { SignOutButton } from "@/components/auth/SignOutButton";
import { initials } from "@/lib/teacher/format";

/** Shows the teacher's name and institute ID with a working sign-out action. */
export function ProfileMenu({ name, loginId }: { name: string; loginId: string }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (event: MouseEvent | TouchEvent) => {
      if (ref.current && !ref.current.contains(event.target as Node)) setOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointer);
    document.addEventListener("touchstart", onPointer);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onPointer);
      document.removeEventListener("touchstart", onPointer);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  return (
    <div ref={ref} className="relative">
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
        className="flex items-center gap-2.5 rounded-xl px-2 py-1.5 hover:bg-brand-soft"
      >
        <span
          aria-hidden="true"
          className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-brand text-sm font-semibold text-brand-soft"
        >
          {initials(name)}
        </span>
        <span className="hidden text-left sm:block">
          <span className="block text-sm font-semibold leading-tight text-ink">{name}</span>
          <span className="block text-xs text-muted">ID {loginId}</span>
        </span>
        <ChevronDown className="h-4 w-4 text-muted" aria-hidden="true" />
        <span className="sr-only">Open profile menu</span>
      </button>

      {open ? (
        <div role="menu" className="absolute right-0 z-40 mt-2 w-64 rounded-2xl border border-line bg-surface p-4 shadow-card">
          <p className="font-semibold text-ink">{name}</p>
          <p className="mt-0.5 text-sm text-muted">
            Teacher ID: <span className="font-mono text-ink">{loginId}</span>
          </p>
          <div className="mt-4 border-t border-line pt-4">
            <SignOutButton />
          </div>
        </div>
      ) : null}
    </div>
  );
}
