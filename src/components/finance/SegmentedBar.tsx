import type * as React from "react";
import { cn } from "@/lib/utils";

export interface SegmentedBarSegment {
  id: string;
  value: number;
  color: string;
  opacity?: number;
  title?: string;
  ariaLabel?: string;
}

export function SegmentedBar({
  segments,
  size = "default",
  selectedId = null,
  onSelect,
  className,
}: {
  segments: SegmentedBarSegment[];
  size?: "default" | "sm";
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  className?: string;
}) {
  const visible = segments.filter((s) => s.value > 0);
  if (visible.length === 0) return null;

  const isCompact = size === "sm";

  return (
    <div
      data-slot="segmented-bar"
      className={cn(
        "flex w-full items-center",
        isCompact ? "h-1 gap-0.5" : "gap-1",
        className,
      )}
    >
      {visible.map((seg) => {
        const baseOpacity = seg.opacity ?? 1;
        const isDimmed = selectedId !== null && selectedId !== seg.id;
        const style: React.CSSProperties = {
          flex: `${seg.value} 1 0%`,
          backgroundColor: seg.color,
          opacity: isDimmed ? 0.24 : baseOpacity,
        };

        if (onSelect) {
          return (
            <button
              key={seg.id}
              type="button"
              onClick={() => onSelect(seg.id)}
              className={cn(
                "cursor-pointer rounded-sm transition-opacity outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring",
                isCompact ? "h-full" : "h-3.5 min-w-[10px]",
              )}
              style={style}
              title={seg.title}
              aria-label={seg.ariaLabel}
            />
          );
        }

        return (
          <span
            key={seg.id}
            className={cn(
              "rounded-sm",
              isCompact ? "h-full" : "h-3.5 min-w-[10px]",
            )}
            style={style}
            title={seg.title}
          />
        );
      })}
    </div>
  );
}

export interface SegmentedBarLegendItem {
  id: string;
  label: React.ReactNode;
  color: string;
  opacity?: number;
}

export function SegmentedBarLegend({
  items,
  selectedId = null,
  onSelect,
  extraCount = 0,
  className,
}: {
  items: SegmentedBarLegendItem[];
  selectedId?: string | null;
  onSelect?: (id: string) => void;
  extraCount?: number;
  className?: string;
}) {
  if (items.length === 0) return null;

  return (
    <div
      data-slot="segmented-bar-legend"
      className={cn("flex flex-wrap items-center gap-x-3 gap-y-2", className)}
    >
      {items.map((item) => {
        const isSelected = selectedId !== null && selectedId === item.id;
        const isDimmed = selectedId !== null && !isSelected;
        const dot = (
          <span
            className="size-2 shrink-0 rounded-full"
            style={{
              backgroundColor: item.color,
              opacity: item.opacity ?? 1,
            }}
          />
        );

        if (onSelect) {
          return (
            <button
              key={`legend-${item.id}`}
              type="button"
              onClick={() => onSelect(item.id)}
              className={`inline-flex cursor-pointer items-center gap-2 rounded-sm text-xs transition-opacity outline-none focus-visible:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                isSelected
                  ? "font-semibold text-foreground"
                  : "font-medium text-muted-foreground"
              }`}
              style={{ opacity: isDimmed ? 0.45 : 1 }}
            >
              {dot}
              <span>{item.label}</span>
            </button>
          );
        }

        return (
          <span
            key={`legend-${item.id}`}
            className="inline-flex items-center gap-2 text-xs font-medium text-muted-foreground"
          >
            {dot}
            <span>{item.label}</span>
          </span>
        );
      })}
      {extraCount > 0 && (
        <span className="text-xs font-medium text-muted-foreground">
          +{extraCount} more
        </span>
      )}
    </div>
  );
}
