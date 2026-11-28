import type { LucideIcon } from "lucide-react";
import type { ReactNode } from "react";
import { IconTile } from "./IconTile";

/** Shared layout for empty and error states. */
export function StateMessage({
  icon,
  title,
  description,
  action,
}: {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="mx-auto flex max-w-md flex-col items-center px-6 py-16 text-center">
      <IconTile icon={icon} size="lg" />
      <h1 className="mt-6 text-2xl font-semibold text-ink">{title}</h1>
      <p className="mt-2 text-base leading-relaxed text-muted">{description}</p>
      {action ? <div className="mt-8">{action}</div> : null}
    </div>
  );
}
