import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title?: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  children?: ReactNode;
  className?: string;
}

export function PageHeader({
  title,
  left,
  right,
  children,
  className,
}: PageHeaderProps) {
  return (
    <header
      data-slot="page-header"
      className={cn(
        "sticky top-0 z-30 -mx-4 -mt-3 border-b border-border bg-card px-4 pt-5 pb-3",
        children ? "flex items-center gap-2" : "grid grid-cols-[1fr_auto_1fr] items-center gap-2",
        className,
      )}
    >
      {children ? (
        children
      ) : (
        <>
          <div className="flex min-w-0 items-center justify-start gap-2">{left}</div>
          <h1 className="truncate text-center text-base font-semibold tracking-tight text-foreground">
            {title}
          </h1>
          <div className="flex min-w-0 items-center justify-end gap-1.5">{right}</div>
        </>
      )}
    </header>
  );
}
