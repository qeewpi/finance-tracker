import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";

export const TRANSACTIONS_PAGE_SIZE = 10;

interface TransactionPaginationProps {
  currentPage: number;
  totalItems: number;
  pageSize?: number;
  onPageChange: (page: number) => void;
}

export function TransactionPagination({
  currentPage,
  totalItems,
  pageSize = TRANSACTIONS_PAGE_SIZE,
  onPageChange,
}: TransactionPaginationProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  if (totalPages <= 1) return null;

  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * pageSize;
  const pageEnd = Math.min(pageStart + pageSize, totalItems);

  return (
    <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
      <span className="tabular-nums text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">
          {pageStart + 1}–{pageEnd}
        </span>{" "}
        of {totalItems}
      </span>
      <div className="flex items-center gap-1.5">
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={safePage <= 1}
          aria-label="Previous page"
          onClick={() => onPageChange(Math.max(1, safePage - 1))}
        >
          <ChevronLeft className="size-4" />
        </Button>
        <Button
          type="button"
          variant="outline"
          size="icon"
          disabled={safePage >= totalPages}
          aria-label="Next page"
          onClick={() => onPageChange(Math.min(totalPages, safePage + 1))}
        >
          <ChevronRight className="size-4" />
        </Button>
      </div>
    </div>
  );
}
