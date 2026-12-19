import { Badge } from "@/components/ui/badge";
import { formatPesoCompact } from "@/lib/gas";
import type { Transaction } from "@/types/finance";

interface TransactionRowProps {
  tx: Transaction;
  onSelect: (tx: Transaction) => void;
  hideAmounts?: boolean;
  showStatus?: boolean;
  showCategory?: boolean;
}

export function TransactionRow({
  tx,
  onSelect,
  hideAmounts = false,
  showStatus = true,
  showCategory = true,
}: TransactionRowProps) {
  const isInflow = tx.type === "Income" || tx.type === "Starting Cash";
  const isUnpaid = tx.status === "Unpaid";
  const initial = (tx.description || "?").charAt(0).toUpperCase();

  return (
    <button
      type="button"
      onClick={() => onSelect(tx)}
      className="-mx-2 flex h-14 w-[calc(100%+1rem)] shrink-0 cursor-pointer items-center gap-3 rounded-md px-2 text-left transition-colors outline-none hover:bg-secondary active:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
    >
      <span
        className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
          isInflow
            ? "bg-[var(--success-tint)] text-[var(--success)]"
            : isUnpaid
              ? "bg-[var(--brand-red-tint)] text-[var(--brand-red)]"
              : "bg-secondary text-foreground"
        }`}
      >
        {initial}
      </span>

      <div className="min-w-0 flex-1">
        <div className="flex items-baseline justify-between gap-3">
          <div className="min-w-0 truncate text-sm font-medium text-foreground">
            {tx.description}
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

        <div className="mt-0.5 flex h-4 items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground">
            <span className="truncate">
              {tx.dateLabel} · {tx.account}
            </span>
            {showStatus &&
              (isUnpaid ? (
                <Badge variant="primary" className="h-4 shrink-0 py-0 text-[10px] leading-none">
                  Unpaid
                </Badge>
              ) : tx.status !== "Paid" ? (
                <Badge variant="outline" className="h-4 shrink-0 py-0 text-[10px] leading-none">
                  {tx.status}
                </Badge>
              ) : null)}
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
