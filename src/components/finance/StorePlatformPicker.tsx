import { useMemo } from "react";
import { Check, ChevronDown, Plus, Sparkles } from "lucide-react";
import {
  Autocomplete,
  AutocompleteContent,
  AutocompleteEmpty,
  AutocompleteInput,
  AutocompleteInputGroup,
  AutocompleteItem,
  AutocompleteList,
  AutocompleteTrigger,
} from "@/components/ui/autocomplete";
import {
  findCanonicalStorePlatform,
  normalizeStorePlatform,
} from "@/lib/optimistic";

type StoreOptionItem =
  | { kind: "match"; id: string; target: string }
  | { kind: "existing"; id: string; target: string; count: number }
  | { kind: "add"; id: string; target: string };

interface StorePlatformPickerProps {
  options: string[];
  counts?: Record<string, number>;
  value: string;
  onValueChange: (value: string) => void;
  placeholder?: string;
}

/**
 * Searchable Store / Platform picker with canonical alias matching,
 * frequency counts, and an explicit "+ Add" action for genuinely new merchants.
 */
export function StorePlatformPicker({
  options,
  counts,
  value,
  onValueChange,
  placeholder = "Search or add store...",
}: StorePlatformPickerProps) {
  const trimmed = value.trim();
  const canonicalMatch = useMemo(
    () => findCanonicalStorePlatform(trimmed, options),
    [trimmed, options],
  );

  const items = useMemo<StoreOptionItem[]>(() => {
    const queryLower = trimmed.toLowerCase();
    const out: StoreOptionItem[] = [];

    if (trimmed && canonicalMatch && canonicalMatch !== trimmed) {
      out.push({
        kind: "match",
        id: `match-${canonicalMatch}`,
        target: canonicalMatch,
      });
    }

    const filtered = options.filter((opt) => {
      if (!queryLower) return true;
      if (opt.toLowerCase().includes(queryLower)) return true;
      if (canonicalMatch && opt.toLowerCase() === canonicalMatch.toLowerCase()) {
        return true;
      }
      return false;
    });

    for (const opt of filtered) {
      out.push({
        kind: "existing",
        id: `opt-${opt.toLowerCase()}`,
        target: opt,
        count: counts?.[opt] ?? 0,
      });
    }

    if (trimmed && !canonicalMatch) {
      const normalized = normalizeStorePlatform(trimmed, options);
      out.push({
        kind: "add",
        id: `add-${normalized.toLowerCase()}`,
        target: normalized,
      });
    }

    return out;
  }, [options, counts, trimmed, canonicalMatch]);

  const handleBlur = () => {
    if (!trimmed) return;
    const snapped =
      findCanonicalStorePlatform(trimmed, options) ??
      normalizeStorePlatform(trimmed, options);
    if (snapped !== value) {
      onValueChange(snapped);
    }
  };

  return (
    <Autocomplete
      items={items}
      value={value}
      onValueChange={(next) => onValueChange(next)}
      itemToStringValue={(entry) => entry.target}
      filter={null}
      openOnInputClick
    >
      <AutocompleteInputGroup>
        <AutocompleteInput
          placeholder={placeholder}
          onBlur={handleBlur}
          className="pr-10"
        />
        <AutocompleteTrigger aria-label="Toggle store list">
          <ChevronDown className="size-4" />
        </AutocompleteTrigger>
      </AutocompleteInputGroup>

      <AutocompleteContent>
        <AutocompleteEmpty>No matching stores</AutocompleteEmpty>
        <AutocompleteList>
          {(entry: StoreOptionItem) => {
            if (entry.kind === "match") {
              return (
                <AutocompleteItem
                  key={entry.id}
                  value={entry}
                  className="mb-1 border border-warning-border bg-warning-tint text-warning data-[highlighted]:bg-warning-tint data-[highlighted]:text-warning"
                >
                  <span className="flex min-w-0 items-center gap-2 text-xs font-medium">
                    <Sparkles className="size-3.5 shrink-0" />
                    <span className="truncate">
                      Matches existing{" "}
                      <span className="font-semibold">"{entry.target}"</span>
                    </span>
                  </span>
                  <span className="shrink-0 text-xs font-semibold">Use</span>
                </AutocompleteItem>
              );
            }

            if (entry.kind === "add") {
              return (
                <AutocompleteItem
                  key={entry.id}
                  value={entry}
                  className="mt-1 border-t border-border"
                >
                  <span className="flex min-w-0 items-center gap-2 font-medium text-primary">
                    <Plus className="size-4 shrink-0" />
                    <span className="truncate">Add "{entry.target}"</span>
                  </span>
                </AutocompleteItem>
              );
            }

            const isSelected =
              trimmed.toLowerCase() === entry.target.toLowerCase();

            return (
              <AutocompleteItem key={entry.id} value={entry}>
                <span className="truncate font-medium text-foreground">
                  {entry.target}
                </span>
                <span className="flex shrink-0 items-center gap-2">
                  {entry.count > 0 && (
                    <span className="tabular-nums text-xs text-muted-foreground">
                      {entry.count}×
                    </span>
                  )}
                  {isSelected && <Check className="size-4 text-primary" />}
                </span>
              </AutocompleteItem>
            );
          }}
        </AutocompleteList>
      </AutocompleteContent>
    </Autocomplete>
  );
}
