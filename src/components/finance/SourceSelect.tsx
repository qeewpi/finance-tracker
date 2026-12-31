import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { SourceAvatar } from "@/components/finance/Icons";
import { formatPesoCompact } from "@/lib/gas";
import type { SourceItem } from "@/types/finance";

interface SourceSelectProps {
  sources: SourceItem[];
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
  hideAmounts?: boolean;
  ariaLabel?: string;
}

/**
 * Branded Base UI select backed strictly by configured Sources (with avatar,
 * account type, and live balance). Preserves legacy source names when editing
 * older transactions so nothing breaks silently.
 */
export function SourceSelect({
  sources,
  value,
  onValueChange,
  placeholder = "Select source",
  hideAmounts = false,
  ariaLabel = "Source",
}: SourceSelectProps) {
  const isLegacyValue =
    Boolean(value) && !sources.some((s) => s.name === value);

  return (
    <Select
      value={value || null}
      onValueChange={(next) => {
        if (next) onValueChange(next);
      }}
    >
      <SelectTrigger aria-label={ariaLabel} className="w-full">
        <SelectValue>
          {(selectedVal: string | null) => {
            if (!selectedVal) {
              return (
                <span className="font-normal text-muted-foreground">
                  {placeholder}
                </span>
              );
            }
            const src = sources.find((s) => s.name === selectedVal);
            return (
              <span className="flex min-w-0 items-center gap-2">
                <SourceAvatar name={selectedVal} size="xs" />
                <span className="truncate font-medium text-foreground">
                  {selectedVal}
                </span>
                {src && !hideAmounts ? (
                  <span className="tabular-nums shrink-0 text-xs font-normal text-muted-foreground">
                    {formatPesoCompact(src.currentBalance)}
                  </span>
                ) : !src ? (
                  <span className="shrink-0 text-xs font-normal text-muted-foreground">
                    Legacy
                  </span>
                ) : null}
              </span>
            );
          }}
        </SelectValue>
      </SelectTrigger>

      <SelectContent>
        {sources.map((src) => (
          <SelectItem key={src.id} value={src.name}>
            <span className="flex min-w-0 items-center gap-2">
              <SourceAvatar name={src.name} size="xs" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium text-foreground">
                  {src.name}
                </span>
                <span className="tabular-nums truncate text-xs font-normal text-muted-foreground">
                  {hideAmounts
                    ? src.type
                    : `${src.type} · ${formatPesoCompact(src.currentBalance)}`}
                </span>
              </span>
            </span>
          </SelectItem>
        ))}

        {isLegacyValue && (
          <SelectItem value={value}>
            <span className="flex min-w-0 items-center gap-2">
              <SourceAvatar name={value} size="xs" />
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-sm font-medium text-foreground">
                  {value}
                </span>
                <span className="truncate text-xs font-normal text-muted-foreground">
                  Legacy entry
                </span>
              </span>
            </span>
          </SelectItem>
        )}
      </SelectContent>
    </Select>
  );
}
