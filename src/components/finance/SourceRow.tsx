import { ChevronRight } from "lucide-react";
import { SourceAvatar } from "@/components/finance/Icons";
import { formatPesoParts } from "@/lib/gas";
import type { SourceItem } from "@/types/finance";

interface SourceRowProps {
  source: SourceItem;
  onSelect: (source: SourceItem) => void;
  hideAmounts?: boolean;
  showType?: boolean;
}

export function SourceRow({
  source,
  onSelect,
  hideAmounts = false,
  showType = true,
}: SourceRowProps) {
  const parts = formatPesoParts(source.currentBalance);

  return (
    <button
      type="button"
      data-slot="source-row"
      onClick={() => onSelect(source)}
      className="-mx-2 flex h-14 w-[calc(100%+1rem)] shrink-0 cursor-pointer items-center justify-between gap-3 rounded-md px-2 text-left transition-colors outline-none hover:bg-secondary active:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
    >
      <div className="flex min-w-0 items-center gap-3">
        <SourceAvatar name={source.name} size="md" />
        <div className="min-w-0">
          <div className="truncate text-sm font-medium text-foreground">
            {source.name}
          </div>
          {showType && (
            <div className="mt-0.5 truncate text-xs text-muted-foreground">
              {source.type}
            </div>
          )}
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-2">
        <div className="tabular-nums text-right text-sm font-semibold text-foreground">
          {hideAmounts ? (
            "•••••"
          ) : (
            <>
              {parts.sign}₱{parts.whole}
              <span className="text-xs font-medium text-muted-foreground">
                .{parts.cents}
              </span>
            </>
          )}
        </div>
        <ChevronRight className="size-4 shrink-0 text-muted-foreground" />
      </div>
    </button>
  );
}
