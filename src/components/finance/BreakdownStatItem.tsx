import type * as React from "react";
import { cn } from "@/lib/utils";

export interface BreakdownStatItemProps {
  label: React.ReactNode;
  subtitle: React.ReactNode;
  amount: React.ReactNode;
  indicatorColor?: string;
  indicatorClassName?: string;
  subtitleClassName?: string;
  amountClassName?: string;
  selected?: boolean;
  dimmed?: boolean;
  onClick?: () => void;
  className?: string;
}

/**
 * Canonical 2-line stat item for 2-column breakdown grids (Cash flow, Spending breakdown).
 * Owns its indicator bar, label/subtitle hierarchy, tabular amount, and interactive states.
 */
export function BreakdownStatItem({
  label,
  subtitle,
  amount,
  indicatorColor,
  indicatorClassName,
  subtitleClassName,
  amountClassName,
  selected = false,
  dimmed = false,
  onClick,
  className,
}: BreakdownStatItemProps) {
  const content = (
    <div className="flex w-full items-center gap-2">
      <span
        className={cn("h-6 w-1 shrink-0 rounded-full", indicatorClassName)}
        style={indicatorColor ? { backgroundColor: indicatorColor } : undefined}
      />
      <div className="min-w-0 flex-1 leading-tight">
        <div className="flex items-baseline justify-between gap-2">
          <span className="truncate text-xs font-medium text-foreground">
            {label}
          </span>
          <span
            className={cn(
              "tabular-nums shrink-0 text-xs font-semibold text-foreground",
              amountClassName,
            )}
          >
            {amount}
          </span>
        </div>
        <div
          className={cn(
            "tabular-nums truncate text-xs text-muted-foreground",
            subtitleClassName,
          )}
        >
          {subtitle}
        </div>
      </div>
    </div>
  );

  const baseClassName = cn(
    "-mx-1.5 flex w-[calc(100%+0.75rem)] items-center rounded-md px-1.5 py-1.5",
    onClick &&
      "cursor-pointer text-left transition-colors outline-none hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring",
    selected && "bg-secondary",
    className,
  );

  if (onClick) {
    return (
      <button
        type="button"
        data-slot="breakdown-stat-item"
        onClick={onClick}
        className={baseClassName}
        style={dimmed ? { opacity: 0.4 } : undefined}
      >
        {content}
      </button>
    );
  }

  return (
    <div
      data-slot="breakdown-stat-item"
      className={baseClassName}
      style={dimmed ? { opacity: 0.4 } : undefined}
    >
      {content}
    </div>
  );
}
