import type { ReactNode } from "react";

import { cn } from "@/components/ui/cn";

export interface SectionHeaderProps {
  /** Small quiet label above the title (sentence case — no all-caps). */
  eyebrow?: string;
  title: string;
  description?: string;
  /** Optional action slot rendered on the right (e.g. a Button). */
  action?: ReactNode;
  className?: string;
}

/** Standard section heading: eyebrow + display-face title + description. */
export function SectionHeader({
  eyebrow,
  title,
  description,
  action,
  className,
}: SectionHeaderProps) {
  return (
    <div
      className={cn("mb-6 flex items-end justify-between gap-4", className)}
    >
      <div className="min-w-0">
        {eyebrow ? (
          <p className="mb-1 text-[0.8125rem] font-medium text-[var(--color-text-secondary)]">
            {eyebrow}
          </p>
        ) : null}
        <h2 className="text-3xl font-semibold tracking-tight text-[var(--color-text)] [font-family:var(--font-display)]">
          {title}
        </h2>
        {description ? (
          <p className="mt-2 max-w-prose text-[0.9375rem] leading-relaxed text-[var(--color-text-secondary)]">
            {description}
          </p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}

export default SectionHeader;
