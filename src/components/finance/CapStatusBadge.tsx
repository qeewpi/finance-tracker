import { AlertTriangle } from "lucide-react";
import { formatWholePeso } from "@/lib/gas";

export function getCapAlertState(
  used: number,
  cap: number,
  bucketColorKey: string,
): {
  left: number;
  isAtLimit: boolean;
  isOver: boolean;
  barColor: string;
  badgeTone: "warn" | "danger" | null;
} {
  const left = cap - used;
  const isAtLimit = cap > 0 && left === 0;
  const isOver = cap > 0 && left < 0;
  const isWarm = bucketColorKey === "amber" || bucketColorKey === "orange";
  const isRed = bucketColorKey === "red";

  const badgeTone = isOver
    ? isRed
      ? "warn"
      : "danger"
    : isAtLimit
      ? isWarm
        ? "danger"
        : "warn"
      : null;

  const barColor = isOver
    ? isRed
      ? "var(--warning)"
      : "var(--destructive)"
    : `var(--cat-${bucketColorKey}-solid)`;

  return { left, isAtLimit, isOver, barColor, badgeTone };
}

export function CapStatusBadge({
  tone,
  overAmount = 0,
  hideAmounts = false,
}: {
  tone: "warn" | "danger";
  overAmount?: number;
  hideAmounts?: boolean;
}) {
  const cls =
    tone === "danger"
      ? "bg-toast-error-bg text-toast-error-fg"
      : "bg-warning-tint text-warning";

  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-sm px-2 py-0.5 text-xs font-semibold tabular-nums ${cls}`}
    >
      <AlertTriangle className="size-3 shrink-0" />
      {overAmount > 0
        ? `Over ${hideAmounts ? "•••" : formatWholePeso(overAmount)}`
        : "At limit"}
    </span>
  );
}
