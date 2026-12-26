import type * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const metricAmountVariants = cva(
  "tabular-nums font-semibold tracking-tight text-foreground",
  {
    variants: {
      size: {
        hero: "text-4xl leading-tight",
        default: "text-2xl leading-tight",
        compact: "text-base leading-snug",
      },
    },
    defaultVariants: {
      size: "default",
    },
  },
);

/**
 * Canonical display component for primary metric/summary amounts.
 * Keeps size, weight, tracking, and tabular numerals identical across views.
 */
export function MetricAmount({
  className,
  size,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof metricAmountVariants>) {
  return (
    <span
      data-slot="metric-amount"
      data-size={size ?? "default"}
      className={cn(metricAmountVariants({ size }), className)}
      {...props}
    />
  );
}

/**
 * Secondary muted fractional cents suffix paired with `<MetricAmount size="hero">`.
 */
export function MetricAmountCents({
  className,
  ...props
}: React.ComponentProps<"span">) {
  return (
    <span
      data-slot="metric-amount-cents"
      className={cn("text-2xl font-medium text-muted-foreground", className)}
      {...props}
    />
  );
}
