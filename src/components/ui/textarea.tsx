import * as React from "react";
import { cn } from "@/lib/utils";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return (
    <textarea
      data-slot="textarea"
      className={cn(
        "flex min-h-[84px] w-full rounded-2xl bg-input px-4 py-3 text-[15px] font-medium text-foreground placeholder:text-[#a1a1a6] transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring/30 focus-visible:bg-card disabled:cursor-not-allowed disabled:opacity-50 resize-y",
        className,
      )}
      {...props}
    />
  );
}

export { Textarea };
