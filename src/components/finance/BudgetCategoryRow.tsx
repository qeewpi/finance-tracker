import { Repeat } from "lucide-react";
import {
  CapStatusBadge,
  getCapAlertState,
} from "@/components/finance/CapStatusBadge";
import { CategoryAvatar } from "@/components/finance/Icons";
import { SegmentedBar } from "@/components/finance/SegmentedBar";
import { formatWholePeso } from "@/lib/gas";
import type { CategoryStylesMap } from "@/types/finance";

export interface BudgetCategoryRowProps {
  name: string;
  limit: number;
  paid: number;
  pending: number;
  entryCount: number;
  hasRepeating?: boolean;
  selected?: boolean;
  hideAmounts?: boolean;
  bucketColorKey?: string;
  categoryStyles?: CategoryStylesMap;
  onSelect: () => void;
}

export function BudgetCategoryRow({
  name,
  limit,
  paid,
  pending,
  entryCount,
  hasRepeating = false,
  selected = false,
  hideAmounts = false,
  bucketColorKey = "green",
  categoryStyles,
  onSelect,
}: BudgetCategoryRowProps) {
  const totalUsed = paid + pending;
  const hasCap = limit > 0;
  const { left, isOver, barColor, badgeTone } = getCapAlertState(
    totalUsed,
    limit,
    bucketColorKey,
  );

  const remainingSeg = hasCap ? Math.max(0, limit - totalUsed) : 0;
  const barSegs = hasCap
    ? [
        { id: "paid", value: paid, color: barColor, opacity: 1 },
        { id: "pending", value: pending, color: barColor, opacity: 0.35 },
        { id: "left", value: remainingSeg, color: "var(--metric-12)", opacity: 1 },
      ]
    : [];

  return (
    <button
      type="button"
      data-slot="budget-category-row"
      onClick={onSelect}
      className={`-mx-2 flex w-[calc(100%+1rem)] shrink-0 cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-left transition-colors outline-none hover:bg-secondary active:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring ${
        selected ? "bg-secondary" : ""
      }`}
    >
      <CategoryAvatar category={name} categoryStyles={categoryStyles} />

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <div className="flex min-w-0 items-center gap-1">
            <span className="truncate text-sm font-medium text-foreground">
              {name}
            </span>
            {hasRepeating && (
              <Repeat
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-label="Has repeating bills"
              />
            )}
          </div>
          <div className="shrink-0 tabular-nums text-right text-sm font-semibold text-foreground">
            {hideAmounts ? (
              "•••••"
            ) : hasCap ? (
              <>
                {formatWholePeso(totalUsed)}{" "}
                <span className="font-normal text-muted-foreground">
                  of {formatWholePeso(limit)}
                </span>
              </>
            ) : (
              formatWholePeso(totalUsed)
            )}
          </div>
        </div>

        <div className="mt-0.5 flex items-center justify-between gap-3 text-xs tabular-nums">
          <span className="truncate text-muted-foreground">
            {pending > 0
              ? `${hideAmounts ? "•••" : formatWholePeso(pending)} pending`
              : "All paid"}
          </span>
          {hasCap && badgeTone ? (
            <CapStatusBadge
              tone={badgeTone}
              overAmount={isOver ? Math.abs(left) : 0}
              hideAmounts={hideAmounts}
            />
          ) : (
            <span className="max-w-[40%] shrink-0 truncate text-right font-medium text-muted-foreground">
              {hasCap
                ? hideAmounts
                  ? "•••"
                  : `${formatWholePeso(left)} left`
                : `${entryCount} ${entryCount === 1 ? "entry" : "entries"}`}
            </span>
          )}
        </div>

        {hasCap && (
          <SegmentedBar segments={barSegs} size="sm" className="mt-2" />
        )}
      </div>
    </button>
  );
}
