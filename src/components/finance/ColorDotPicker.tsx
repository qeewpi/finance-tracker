import { CATEGORY_COLOR_OPTIONS } from "@/components/finance/Icons";

interface ColorDotPickerProps {
  label: string;
  value: string;
  onChange: (colorKey: string) => void;
  disabled?: boolean;
}

export function ColorDotPicker({
  label,
  value,
  onChange,
  disabled = false,
}: ColorDotPickerProps) {
  const activeColorLabel =
    CATEGORY_COLOR_OPTIONS.find((c) => c.key === value)?.label ?? "Neutral";

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between text-xs font-medium text-muted-foreground">
        <span>{label}</span>
        <span>{activeColorLabel}</span>
      </div>
      <div className="flex items-center justify-between gap-2">
        {CATEGORY_COLOR_OPTIONS.map((c) => {
          const isSelected = value === c.key;
          return (
            <button
              key={c.key}
              type="button"
              disabled={disabled}
              title={c.label}
              aria-label={`${label}: ${c.label}`}
              aria-pressed={isSelected}
              onClick={() => onChange(c.key)}
              className={`size-7 cursor-pointer rounded-full border-2 transition-transform outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                isSelected
                  ? "scale-110 border-foreground"
                  : "border-transparent"
              }`}
              style={{ backgroundColor: `var(--cat-${c.key}-solid)` }}
            />
          );
        })}
      </div>
    </div>
  );
}
