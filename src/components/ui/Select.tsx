import { forwardRef, type SelectHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  label: string;
  hint?: string;
}

/** Native select styled like Input (keeps mobile pickers and accessibility). */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select({ label, hint, id, className, children, ...props }, ref) {
  const selectId = id ?? props.name;
  return (
    <div className="space-y-1.5">
      <label htmlFor={selectId} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <select
        ref={ref}
        id={selectId}
        className={cn("h-12 w-full rounded-xl border border-line bg-surface px-4 text-base text-ink transition-colors focus:border-brand", className)}
        {...props}
      >
        {children}
      </select>
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
    </div>
  );
});
