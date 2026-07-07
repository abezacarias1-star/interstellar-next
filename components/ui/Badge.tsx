import type { HTMLAttributes } from "react";

import { cn } from "@/components/ui/cn";

type BadgeVariant = "neutral" | "accent" | "success" | "warning" | "danger";

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant;
}

const base =
  "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium";

const variantStyles: Record<BadgeVariant, string> = {
  neutral:
    "bg-[var(--color-surface-3)] text-[var(--color-text-secondary)] border border-[var(--color-border)]",
  accent:
    "bg-[var(--color-accent-muted)] text-[var(--color-accent-hover)] border border-[var(--color-accent-border)]",
  success:
    "bg-[var(--color-success-muted)] text-[var(--color-success)] border border-[rgba(52,211,153,0.3)]",
  warning:
    "bg-[var(--color-warning-muted)] text-[var(--color-warning)] border border-[rgba(251,191,36,0.3)]",
  danger:
    "bg-[var(--color-danger-muted)] text-[var(--color-danger)] border border-[rgba(248,113,113,0.3)]",
};

/** Small status/tag chip in the five token palettes. */
export function Badge({
  variant = "neutral",
  className,
  children,
  ...rest
}: BadgeProps) {
  return (
    <span className={cn(base, variantStyles[variant], className)} {...rest}>
      {children}
    </span>
  );
}

export default Badge;
