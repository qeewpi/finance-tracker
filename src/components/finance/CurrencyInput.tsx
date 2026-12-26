import type * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Canonical large currency input (₱ prefix + tabular numeric input).
 * Shared by ExpenseFormView and SourceDetailView so amount inputs keep identical typography & spacing.
 */
export function CurrencyInput({
  className,
  ...props
}: Omit<React.ComponentProps<"input">, "type">) {
  return (
    <div
      data-slot="currency-input"
      className={cn(
        "flex items-center gap-2 rounded-md border border-border bg-card px-4 py-3 focus-within:border-ring focus-within:outline-2 focus-within:-outline-offset-1 focus-within:outline-ring/40",
        className,
      )}
    >
      <span className="text-2xl font-semibold text-muted-foreground">₱</span>
      <input
        type="number"
        step="0.01"
        min="0"
        inputMode="decimal"
        placeholder="0.00"
        className="tabular-nums w-full bg-transparent text-3xl font-semibold tracking-tight text-foreground outline-none placeholder:text-[var(--ink-3)]"
        {...props}
      />
    </div>
  );
}
