import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

interface PageHeaderProps {
  title: ReactNode;
  left?: ReactNode;
  right?: ReactNode;
  className?: string;
}

export function PageHeader({ title, left, right, className }: PageHeaderProps) {
  return (
    <header
      data-slot="page-header"
      className={cn(
        "-mx-4 -mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-b border-border bg-card px-4 pt-5 pb-3",
        className,
      )}
    >
      <div className="flex min-w-0 items-center justify-start gap-2">{left}</div>
      <h1 className="truncate text-center text-base font-semibold tracking-tight text-foreground">
        {title}
      </h1>
      <div className="flex min-w-0 items-center justify-end gap-1.5">{right}</div>
    </header>
  );
}
