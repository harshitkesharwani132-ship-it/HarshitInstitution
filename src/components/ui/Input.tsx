import { forwardRef, type InputHTMLAttributes } from "react";
import { cn } from "@/lib/cn";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  label: string;
  hint?: string;
}

export const Input = forwardRef<HTMLInputElement, InputProps>(function Input(
  { label, hint, id, className, ...props },
  ref,
) {
  const inputId = id ?? props.name;
  return (
    <div className="space-y-1.5">
      <label htmlFor={inputId} className="block text-sm font-medium text-ink">
        {label}
      </label>
      <input
        ref={ref}
        id={inputId}
        className={cn(
          "h-12 w-full rounded-xl border border-line bg-surface px-4 text-base text-ink placeholder:text-muted transition-colors focus:border-brand",
          className,
        )}
        {...props}
      />
      {hint ? <p className="text-sm text-muted">{hint}</p> : null}
    </div>
  );
});
