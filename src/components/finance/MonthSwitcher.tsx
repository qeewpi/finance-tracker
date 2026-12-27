import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";

export interface MonthOption {
  key: string;
  shortLabel: string;
  longLabel: string;
  yearLabel: string;
}

export function MonthSwitcher({
  months,
  monthKey,
  monthLabel,
  yearLabel,
  onSelectMonth,
  ariaLabel = "Select month",
}: {
  months: MonthOption[];
  monthKey: string;
  monthLabel: string;
  yearLabel: string;
  onSelectMonth: (monthKey: string) => void;
  ariaLabel?: string;
}) {
  return (
    <div
      data-slot="month-switcher"
      className="flex items-center justify-between gap-2"
    >
      {months.length > 1 ? (
        <ToggleGroup<string>
          value={[monthKey]}
          onValueChange={(next) => {
            const picked = next[0];
            if (picked) onSelectMonth(picked);
          }}
          aria-label={ariaLabel}
        >
          {months.slice(0, 4).map((m) => (
            <ToggleGroupItem key={m.key} value={m.key}>
              {m.shortLabel}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
      ) : (
        <span className="text-xs font-semibold text-foreground">
          {monthLabel}
        </span>
      )}
      <span className="text-xs font-medium text-muted-foreground">
        {yearLabel}
      </span>
    </div>
  );
}
