import * as React from "react";
import { Button as BaseButton } from "@base-ui/react/button";
import { ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

function Card({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "bg-card text-card-foreground flex flex-col gap-3.5 rounded-xl border border-border p-4",
        className,
      )}
      {...props}
    />
  );
}

function CardHeader({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "-mx-4 flex items-center justify-between gap-2 border-b border-border px-4 pb-3",
        className,
      )}
      {...props}
    />
  );
}

function CardHeaderLink({
  className,
  children,
  ...props
}: React.ComponentProps<typeof BaseButton>) {
  return (
    <BaseButton
      type="button"
      data-slot="card-header-link"
      className={cn(
        "group -my-2 -mr-1.5 inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-md px-1.5 py-2 text-xs font-semibold text-muted-foreground transition-colors outline-none hover:text-foreground active:text-foreground focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-ring",
        className,
      )}
      {...props}
    >
      <span>{children}</span>
      <ChevronRight className="size-3.5 shrink-0 transition-transform group-hover:translate-x-0.5" />
    </BaseButton>
  );
}

function CardTitle({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn("text-sm font-semibold tracking-tight text-foreground", className)}
      {...props}
    />
  );
}

function CardContent({ className, ...props }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("flex flex-col gap-3", className)}
      {...props}
    />
  );
}

export { Card, CardHeader, CardHeaderLink, CardTitle, CardContent };
