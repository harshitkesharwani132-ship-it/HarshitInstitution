import Link from "next/link";
import type { ButtonHTMLAttributes, ReactNode } from "react";
import { cn } from "@/lib/cn";

type Variant = "primary" | "secondary" | "ghost";
type Size = "md" | "lg";

const base =
  "inline-flex items-center justify-center gap-2 rounded-xl font-semibold transition-colors duration-150 disabled:cursor-not-allowed disabled:opacity-60";

const variants: Record<Variant, string> = {
  primary: "bg-brand text-surface shadow-sm hover:bg-brand-dark",
  secondary: "border border-line bg-surface text-ink hover:border-brand hover:text-brand",
  ghost: "text-muted hover:bg-brand-soft hover:text-brand",
};

const sizes: Record<Size, string> = {
  md: "h-11 px-5 text-sm",
  lg: "h-12 px-6 text-base",
};

interface StyleProps {
  variant?: Variant;
  size?: Size;
  fullWidth?: boolean;
  className?: string;
}

export function buttonStyles({ variant = "primary", size = "md", fullWidth, className }: StyleProps) {
  return cn(base, variants[variant], sizes[size], fullWidth && "w-full", className);
}

export function Button({
  variant,
  size,
  fullWidth,
  className,
  ...props
}: StyleProps & ButtonHTMLAttributes<HTMLButtonElement>) {
  return <button className={buttonStyles({ variant, size, fullWidth, className })} {...props} />;
}

export function ButtonLink({
  href,
  children,
  variant,
  size,
  fullWidth,
  className,
}: StyleProps & { href: string; children: ReactNode }) {
  return (
    <Link href={href} className={buttonStyles({ variant, size, fullWidth, className })}>
      {children}
    </Link>
  );
}
