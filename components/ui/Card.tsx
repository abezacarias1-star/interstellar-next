import { forwardRef, type HTMLAttributes } from "react";

import { cn } from "@/components/ui/cn";

type CardVariant = "default" | "raised" | "interactive";

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  variant?: CardVariant;
}

const base =
  "rounded-[var(--radius-lg)] border border-[var(--color-border)] p-6";

const variantStyles: Record<CardVariant, string> = {
  default: "bg-[var(--color-surface-1)] shadow-[var(--shadow-sm)]",
  raised: "bg-[var(--color-surface-2)] shadow-[var(--shadow-md)]",
  interactive: [
    "bg-[var(--color-surface-1)] shadow-[var(--shadow-sm)]",
    "transition-[border-color,transform,box-shadow] duration-200 ease-out",
    "hover:border-[var(--color-border-strong)] hover:-translate-y-px",
    "hover:shadow-[var(--shadow-md)]",
  ].join(" "),
};

/**
 * Surface panel for the token design system. `default` for resting content,
 * `raised` for modals/popovers, `interactive` for clickable cards.
 */
export const Card = forwardRef<HTMLDivElement, CardProps>(function Card(
  { variant = "default", className, children, ...rest },
  ref,
) {
  return (
    <div
      ref={ref}
      className={cn(base, variantStyles[variant], className)}
      {...rest}
    >
      {children}
    </div>
  );
});

export default Card;
