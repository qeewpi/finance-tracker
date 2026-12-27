import { Separator } from "@/components/ui/separator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export type TransactionStatusFilter = "All" | "Pending";

interface TransactionFilterStripProps {
  statusFilter: TransactionStatusFilter;
  onStatusFilterChange: (next: TransactionStatusFilter) => void;
  typeFilters?: string[];
  onTypeFiltersChange?: (next: string[]) => void;
}

const TYPE_OPTIONS = [
  { value: "Expense", label: "Expenses", variant: "expense" },
  { value: "Income", label: "Income", variant: "income" },
] as const;

export function TransactionFilterStrip({
  statusFilter,
  onStatusFilterChange,
  typeFilters,
  onTypeFiltersChange,
}: TransactionFilterStripProps) {
  return (
    <div className="no-scrollbar flex w-full items-center gap-2 overflow-x-auto pb-0.5">
      <ToggleGroup<TransactionStatusFilter>
        value={[statusFilter]}
        onValueChange={(next) => {
          const picked = next[0];
          if (picked) {
            onStatusFilterChange(picked);
          }
        }}
        aria-label="Filter by status"
        className="shrink-0"
      >
        {(["All", "Pending"] as const).map((tab) => (
          <ToggleGroupItem key={tab} value={tab}>
            {tab}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {typeFilters && onTypeFiltersChange && (
        <>
          <Separator orientation="vertical" className="mx-0.5" />
          <ToggleGroup<string>
            multiple
            value={typeFilters}
            onValueChange={onTypeFiltersChange}
            aria-label="Filter by type"
            className="flex-1"
          >
            {TYPE_OPTIONS.map((item) => (
              <ToggleGroupItem
                key={item.value}
                value={item.value}
                variant={item.variant}
                className="flex-1"
              >
                {item.label}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </>
      )}
    </div>
  );
}
