import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/cn";

export function IconTile({
  icon: Icon,
  size = "md",
  className,
}: {
  icon: LucideIcon;
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <span
      aria-hidden="true"
      className={cn(
        "inline-flex shrink-0 items-center justify-center rounded-xl bg-brand-soft text-brand",
        size === "md" ? "h-12 w-12" : "h-16 w-16 rounded-2xl",
        className,
      )}
    >
      <Icon className={size === "md" ? "h-6 w-6" : "h-8 w-8"} strokeWidth={1.75} />
    </span>
  );
}
