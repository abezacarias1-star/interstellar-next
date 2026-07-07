import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

import Icon from "@/components/ui/Icon";
import { cn } from "@/components/ui/cn";

export interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  hint?: string;
  /** Optional action slot (e.g. a Button or link) below the hint. */
  action?: ReactNode;
  className?: string;
}

/** Quiet centered placeholder for empty lists/searches. */
export function EmptyState({
  icon,
  title,
  hint,
  action,
  className,
}: EmptyStateProps) {
  return (
    <div
      className={cn(
        "flex flex-col items-center justify-center gap-2 px-6 py-14 text-center",
        className,
      )}
    >
      <span className="text-[1.75rem] text-[var(--color-text-muted)]">
        <Icon icon={icon} />
      </span>
      <p className="text-base font-semibold text-[var(--color-text)]">
        {title}
      </p>
      {hint ? (
        <p className="max-w-sm text-sm text-[var(--color-text-secondary)]">
          {hint}
        </p>
      ) : null}
      {action ? <div className="mt-3">{action}</div> : null}
    </div>
  );
}

export default EmptyState;
