import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Canonical display component for primary metric/summary amounts.
 * Keeps size, weight, tracking, and tabular numerals identical across cards.
 */
export function MetricAmount({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="metric-amount"
      className={cn(
        "tabular-nums text-2xl font-semibold leading-tight tracking-tight text-foreground",
        className,
      )}
      {...props}
    />
  );
}
