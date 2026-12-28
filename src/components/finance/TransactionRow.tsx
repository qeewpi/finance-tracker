import { Repeat } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { CategoryAvatar } from "@/components/finance/Icons";
import { formatPesoCompact } from "@/lib/gas";
import type { CategoryStylesMap, Transaction } from "@/types/finance";

interface TransactionRowProps {
  tx: Transaction;
  onSelect: (tx: Transaction) => void;
  categoryStyles?: CategoryStylesMap;
  hideAmounts?: boolean;
  showStatus?: boolean;
  showCategory?: boolean;
}

export function TransactionRow({
  tx,
  onSelect,
  categoryStyles,
  hideAmounts = false,
  showStatus = true,
  showCategory = true,
}: TransactionRowProps) {
  const isInflow = tx.type === "Income";
  const isPending = tx.status === "Pending";
  const isPendingExpense = isPending && !isInflow;

  return (
    <button
      type="button"
      data-slot="transaction-row"
      onClick={() => onSelect(tx)}
      className="-mx-2 flex h-14 w-[calc(100%+1rem)] shrink-0 cursor-pointer items-center gap-3 rounded-md px-2 text-left transition-colors outline-none hover:bg-secondary active:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
    >
      <CategoryAvatar
        category={tx.category}
        categoryStyles={categoryStyles}
      />

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <div className="flex min-w-0 items-center gap-1">
            <span className="truncate text-sm font-medium text-foreground">
              {tx.description}
            </span>
            {tx.isRecurring && (
              <Repeat
                className="size-3.5 shrink-0 text-muted-foreground"
                aria-label="Repeating monthly"
              />
            )}
          </div>
          <div
            className={`shrink-0 tabular-nums text-right text-sm font-semibold ${
              isInflow ? "text-[var(--success)]" : "text-foreground"
            }`}
          >
            {hideAmounts
              ? "•••••"
              : `${isInflow ? "+" : "-"}${formatPesoCompact(tx.amount)}`}
          </div>
        </div>

        <div className="mt-0.5 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
            <span className="truncate">
              {tx.dateLabel} · {tx.account}
            </span>
            {showStatus &&
              isPending && (
                <Badge
                  variant={isPendingExpense ? "primary" : "outline"}
                  className="shrink-0"
                >
                  Pending
                </Badge>
              )}
          </div>
          {showCategory && tx.category && (
            <div className="max-w-[40%] shrink-0 truncate text-right text-xs font-medium text-muted-foreground">
              {tx.category}
            </div>
          )}
        </div>
      </div>
    </button>
  );
}
