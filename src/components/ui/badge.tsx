import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const badgeVariants = cva(
  "inline-flex items-center justify-center rounded-md border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors",
  {
    variants: {
      variant: {
        default: "border-border bg-secondary text-foreground",
        primary: "border-[var(--brand-red-tint-2)] bg-[var(--brand-red-tint)] text-[var(--brand-red)]",
        success: "border-[#c7ecd3] bg-[#e9f7ee] text-[#146c2e] dark:border-emerald-800/60 dark:bg-emerald-950/60 dark:text-emerald-400",
        warning: "border-[#fde2ba] bg-[#fff4e5] text-[#b25e09] dark:border-amber-800/60 dark:bg-amber-950/60 dark:text-amber-400",
        outline: "border-border bg-card text-muted-foreground",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function Badge({
  className,
  variant,
  ...props
}: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return (
    <span
      data-slot="badge"
      className={cn(badgeVariants({ variant }), className)}
      {...props}
    />
  );
}

export { Badge, badgeVariants };
