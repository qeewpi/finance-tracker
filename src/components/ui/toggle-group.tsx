import * as React from "react";
import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import { ToggleGroup as BaseToggleGroup } from "@base-ui/react/toggle-group";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const toggleChipVariants = cva(
  "inline-flex h-7 cursor-pointer items-center justify-center rounded-sm px-2.5 text-xs font-medium whitespace-nowrap transition-colors select-none outline-none focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  {
    variants: {
      variant: {
        default:
          "text-muted-foreground hover:bg-secondary hover:text-foreground data-[pressed]:bg-foreground data-[pressed]:text-card",
        primary:
          "text-muted-foreground hover:bg-secondary hover:text-foreground data-[pressed]:bg-[var(--brand-red-tint)] data-[pressed]:text-[var(--brand-red)]",
        expense:
          "text-muted-foreground hover:bg-secondary hover:text-foreground data-[pressed]:bg-[var(--brand-red-tint)] data-[pressed]:text-[var(--brand-red)]",
        income:
          "text-muted-foreground hover:bg-secondary hover:text-foreground data-[pressed]:bg-[#e9f7ee] data-[pressed]:text-[#146c2e] dark:data-[pressed]:bg-emerald-950/60 dark:data-[pressed]:text-emerald-400",
        savings:
          "text-muted-foreground hover:bg-secondary hover:text-foreground data-[pressed]:bg-[#eef5ff] data-[pressed]:text-[#0060df] dark:data-[pressed]:bg-blue-950/60 dark:data-[pressed]:text-blue-400",
      },
    },
    defaultVariants: {
      variant: "default",
    },
  },
);

function ToggleGroup<Value extends string>({
  className,
  ...props
}: React.ComponentProps<typeof BaseToggleGroup<Value>>) {
  return (
    <BaseToggleGroup
      data-slot="toggle-group"
      className={cn(
        "inline-flex items-center gap-0.5 rounded-md border border-border bg-card p-0.5",
        className,
      )}
      {...props}
    />
  );
}

function ToggleGroupItem<Value extends string>({
  className,
  variant,
  ...props
}: React.ComponentProps<typeof BaseToggle<Value>> &
  VariantProps<typeof toggleChipVariants>) {
  return (
    <BaseToggle
      data-slot="toggle-group-item"
      className={cn(toggleChipVariants({ variant }), className)}
      {...props}
    />
  );
}

export { ToggleGroup, ToggleGroupItem, toggleChipVariants };
