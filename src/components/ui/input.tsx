import * as React from "react";
import { Input as BaseInput } from "@base-ui/react/input";
import { cn } from "@/lib/utils";

function Input({
  className,
  type,
  ...props
}: React.ComponentProps<typeof BaseInput>) {
  return (
    <BaseInput
      type={type}
      data-slot="input"
      className={cn(
        "flex h-11 w-full rounded-2xl bg-input px-4 py-2 text-[15px] font-medium text-foreground placeholder:text-[#a1a1a6] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:bg-card data-[disabled]:cursor-not-allowed data-[disabled]:opacity-50 disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
