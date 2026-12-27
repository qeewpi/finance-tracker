import { CategoryAvatar } from "@/components/finance/Icons";
import { formatWholePeso } from "@/lib/gas";
import type { CategoryStylesMap } from "@/types/finance";

export interface BudgetCategoryRowProps {
  name: string;
  limit: number;
  paid: number;
  pending: number;
  entryCount: number;
  selected?: boolean;
  hideAmounts?: boolean;
  categoryStyles?: CategoryStylesMap;
  onSelect: () => void;
}

export function BudgetCategoryRow({
  name,
  limit,
  paid,
  pending,
  entryCount,
  selected = false,
  hideAmounts = false,
  categoryStyles,
  onSelect,
}: BudgetCategoryRowProps) {
  const totalUsed = paid + pending;
  const hasCap = limit > 0;
  const left = limit - totalUsed;
  const isOver = hasCap && left < 0;
  const barColor = isOver ? "var(--destructive)" : "var(--success)";

  const remainingSeg = hasCap ? Math.max(0, limit - totalUsed) : 0;
  const barSegs = hasCap
    ? [
        paid > 0
          ? { key: "paid", val: paid, color: barColor, opacity: 1 }
          : null,
        pending > 0
          ? { key: "pending", val: pending, color: barColor, opacity: 0.35 }
          : null,
        remainingSeg > 0
          ? { key: "left", val: remainingSeg, color: "var(--metric-12)", opacity: 1 }
          : null,
      ].filter(
        (s): s is { key: string; val: number; color: string; opacity: number } =>
          Boolean(s),
      )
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
          <div className="min-w-0 truncate text-sm font-medium text-foreground">
            {name}
          </div>
          <div className="shrink-0 tabular-nums text-right text-sm font-semibold text-foreground">
            {hideAmounts ? (
              "•••••"
            ) : hasCap ? (
              <>
                {formatWholePeso(totalUsed)}{" "}
                <span className="font-normal text-muted-foreground">
                  / {formatWholePeso(limit)}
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
          <span
            className={`max-w-[40%] shrink-0 truncate text-right font-medium ${
              isOver ? "text-destructive" : "text-muted-foreground"
            }`}
          >
            {hasCap
              ? hideAmounts
                ? "•••"
                : isOver
                  ? `Over ${formatWholePeso(Math.abs(left))}`
                  : `${formatWholePeso(left)} left`
              : `${entryCount} ${entryCount === 1 ? "entry" : "entries"}`}
          </span>
        </div>

        {barSegs.length > 0 && (
          <div className="mt-2 flex h-1 w-full items-center gap-0.5">
            {barSegs.map((seg) => (
              <span
                key={seg.key}
                className="h-full rounded-sm"
                style={{
                  flex: `${seg.val} 1 0%`,
                  backgroundColor: seg.color,
                  opacity: seg.opacity,
                }}
              />
            ))}
          </div>
        )}
      </div>
    </button>
  );
}
