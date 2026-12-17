import * as React from "react";
import { cn } from "@/lib/utils";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return (
    <input
      type={type}
      data-slot="input"
      className={cn(
        "flex h-11 w-full rounded-2xl bg-input px-4 py-2 text-[15px] font-medium text-foreground placeholder:text-[#a1a1a6] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:bg-card disabled:cursor-not-allowed disabled:opacity-50",
        className,
      )}
      {...props}
    />
  );
}

export { Input };
