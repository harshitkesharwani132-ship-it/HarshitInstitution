import Link from "next/link";
import { siteConfig } from "@/config/site";
import { cn } from "@/lib/cn";

/** Logo placeholder: replace the "H" tile with the real logo when it is ready. */
export function LogoMark({ size = "md", className }: { size?: "md" | "lg"; className?: string }) {
  const lg = size === "lg";
  return (
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex shrink-0 items-center justify-center bg-brand font-bold text-surface",
        lg ? "h-20 w-20 rounded-3xl text-4xl shadow-lift" : "h-10 w-10 rounded-xl text-lg",
        className,
      )}
    >
      H
      <span
        className={cn(
          "absolute left-1/2 -translate-x-1/2 rounded-full bg-brass",
          lg ? "bottom-3 h-[3px] w-7" : "bottom-1.5 h-0.5 w-4",
        )}
      />
    </span>
  );
}

export function Logo({ href = "/", className }: { href?: string; className?: string }) {
  return (
    <Link href={href} className={cn("inline-flex items-center gap-3 rounded-xl", className)}>
      <LogoMark />
      <span className="text-lg font-bold tracking-tight text-ink">{siteConfig.name}</span>
    </Link>
  );
}
