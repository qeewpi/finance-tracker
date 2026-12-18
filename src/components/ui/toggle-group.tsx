import * as React from "react";
import { Toggle as BaseToggle } from "@base-ui/react/toggle";
import { ToggleGroup as BaseToggleGroup } from "@base-ui/react/toggle-group";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const toggleChipVariants = cva(
  "cursor-pointer rounded-full px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/40 data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
  {
    variants: {
      variant: {
        default:
          "bg-secondary text-muted-foreground hover:bg-accent data-[pressed]:bg-foreground data-[pressed]:text-card",
        primary:
          "bg-secondary text-muted-foreground hover:bg-accent data-[pressed]:bg-[#ffecee] data-[pressed]:text-[#e0192d]",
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
      className={cn("inline-flex items-center gap-1.5", className)}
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
