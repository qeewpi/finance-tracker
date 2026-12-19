import { useMemo, useState } from "react";
import { Check, ChevronRight, Pencil, Plus, Settings, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { TransactionRow } from "@/components/finance/TransactionRow";
import { formatPesoCompact, formatWholePeso } from "@/lib/gas";
import type { Transaction } from "@/types/finance";

const METRIC_VARS = [
  "var(--metric-1)",
  "var(--metric-2)",
  "var(--metric-3)",
  "var(--metric-4)",
  "var(--metric-5)",
  "var(--metric-6)",
] as const;

const MONTH_LONG = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

const MONTH_SHORT = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const DAY_SHORT = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export interface CategoryMetric {
  id: string;
  name: string;
  total: number;
  count: number;
  pct: number;
  color: string;
  entries: Transaction[];
}

export interface DailyMetricPoint {
  dateIso: string;
  label: string;
  total: number;
  isHighlight: boolean;
}

export interface MonthOption {
  key: string; // YYYY-MM
  shortLabel: string; // Dec
  longLabel: string; // December
  yearLabel: string; // Dec 2026
}

export interface MetricsSummary {
  monthKey: string;
  monthLabel: string;
  yearLabel: string;
  availableMonths: MonthOption[];
  grandTotal: number;
  dailyAvg: number;
  categories: CategoryMetric[];
  daily: DailyMetricPoint[];
}

function getMetricColor(index: number): string {
  return METRIC_VARS[index % METRIC_VARS.length];
}

function parseIsoDate(iso: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]) - 1;
  const day = Number(m[3]);
  const date = new Date(year, month, day);
  return Number.isNaN(date.getTime()) ? null : date;
}

function toIsoDate(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function formatMonthOption(key: string): MonthOption {
  const [y, mStr] = key.split("-");
  const idx = Math.max(0, Math.min(11, Number(mStr) - 1));
  return {
    key,
    shortLabel: MONTH_SHORT[idx] || key,
    longLabel: MONTH_LONG[idx] || key,
    yearLabel: `${MONTH_SHORT[idx] || key} ${y || ""}`.trim(),
  };
}

function getDaysElapsed(monthKey: string, todayIso: string, maxTxDay: number): number {
  const [yStr, mStr] = monthKey.split("-");
  const y = Number(yStr);
  const m = Number(mStr);
  if (!y || !m) return Math.max(1, maxTxDay);

  if (todayIso && todayIso.startsWith(monthKey)) {
    const day = Number(todayIso.slice(8, 10));
    return Math.max(1, day || maxTxDay);
  }

  const daysInMonth = new Date(y, m, 0).getDate();
  return Math.max(1, maxTxDay > 0 ? Math.min(daysInMonth, Math.max(maxTxDay, daysInMonth)) : daysInMonth);
}

export function computeMetricsSummary(
  transactions: Transaction[],
  todayIso: string,
  selectedMonthKey?: string,
  fallbackMonthLabel?: string,
): MetricsSummary {
  const expenses = transactions.filter((tx) => tx.type === "Expense" && tx.amount > 0);

  const monthKeysSet = new Set<string>();
  for (const tx of expenses) {
    if (tx.dateIso && tx.dateIso.length >= 7) {
      monthKeysSet.add(tx.dateIso.slice(0, 7));
    }
  }

  const sortedKeys = Array.from(monthKeysSet).sort((a, b) => b.localeCompare(a));
  const todayMonthKey = todayIso && todayIso.length >= 7 ? todayIso.slice(0, 7) : "";
  const defaultMonthKey =
    sortedKeys.length > 0
      ? todayMonthKey && monthKeysSet.has(todayMonthKey)
        ? todayMonthKey
        : sortedKeys[0]
      : todayMonthKey;

  const activeMonthKey =
    selectedMonthKey && monthKeysSet.has(selectedMonthKey) ? selectedMonthKey : defaultMonthKey;

  const availableMonths = sortedKeys.map(formatMonthOption);
  const monthExpenses = activeMonthKey
    ? expenses.filter((tx) => tx.dateIso && tx.dateIso.slice(0, 7) === activeMonthKey)
    : expenses;

  const byCategory = new Map<string, { name: string; total: number; entries: Transaction[] }>();
  let maxTxDay = 0;
  let latestTxIso = "";
  const dailyTotals = new Map<string, number>();

  for (const tx of monthExpenses) {
    const name = tx.category?.trim() || "Uncategorized";
    const key = name.toLowerCase();
    const bucket = byCategory.get(key) ?? { name, total: 0, entries: [] };
    bucket.total += tx.amount;
    bucket.entries.push(tx);
    byCategory.set(key, bucket);

    if (tx.dateIso) {
      dailyTotals.set(tx.dateIso, (dailyTotals.get(tx.dateIso) ?? 0) + tx.amount);
      if (tx.dateIso > latestTxIso) latestTxIso = tx.dateIso;
      const dayNum = Number(tx.dateIso.slice(8, 10));
      if (dayNum > maxTxDay) maxTxDay = dayNum;
    }
  }

  const rawRows = Array.from(byCategory.entries())
    .map(([id, value]) => ({
      id,
      name: value.name,
      total: value.total,
      count: value.entries.length,
      entries: value.entries.sort((a, b) => b.dateIso.localeCompare(a.dateIso) || b.row - a.row),
    }))
    .sort((a, b) => b.total - a.total);

  const grandTotal = rawRows.reduce((sum, row) => sum + row.total, 0);

  const categories: CategoryMetric[] = rawRows.map((row, idx) => ({
    ...row,
    pct: grandTotal > 0 ? (row.total / grandTotal) * 100 : 0,
    color: getMetricColor(idx),
  }));

  const daysElapsed = activeMonthKey
    ? getDaysElapsed(activeMonthKey, todayIso, maxTxDay)
    : Math.max(1, maxTxDay);
  const dailyAvg = grandTotal / daysElapsed;

  // Build 7-day rolling window ending on today (for active month) or latest expense date
  const anchorIso =
    activeMonthKey && todayIso && todayIso.startsWith(activeMonthKey)
      ? todayIso
      : latestTxIso || todayIso;
  const anchorDate = (anchorIso && parseIsoDate(anchorIso)) || new Date();
  const daily: DailyMetricPoint[] = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(anchorDate.getFullYear(), anchorDate.getMonth(), anchorDate.getDate() - i);
    const iso = toIsoDate(d);
    daily.push({
      dateIso: iso,
      label: DAY_SHORT[d.getDay()],
      total: dailyTotals.get(iso) ?? 0,
      isHighlight: i === 0,
    });
  }

  const activeMeta = activeMonthKey ? formatMonthOption(activeMonthKey) : null;
  return {
    monthKey: activeMonthKey,
    monthLabel: activeMeta?.longLabel || fallbackMonthLabel || "This Month",
    yearLabel: activeMeta?.yearLabel || fallbackMonthLabel || "Monthly Spend",
    availableMonths,
    grandTotal,
    dailyAvg,
    categories,
    daily,
  };
}

function polarToCartesian(cx: number, cy: number, r: number, angleRad: number) {
  return {
    x: cx + r * Math.cos(angleRad),
    y: cy + r * Math.sin(angleRad),
  };
}

function buildRoundedWedgePath(
  cx: number,
  cy: number,
  rInner: number,
  rOuter: number,
  startAngle: number,
  endAngle: number,
  cornerR: number,
): string {
  const padOuter = Math.asin(Math.min(0.45, cornerR / (rOuter - cornerR)));
  const padInner = Math.asin(Math.min(0.45, cornerR / (rInner + cornerR)));
  const rO = rOuter - cornerR;
  const rI = rInner + cornerR;

  const mid = (startAngle + endAngle) / 2;
  const safeSO = Math.min(startAngle + padOuter, mid - 0.01);
  const safeEO = Math.max(endAngle - padOuter, mid + 0.01);
  const safeSI = Math.min(startAngle + padInner, mid - 0.01);
  const safeEI = Math.max(endAngle - padInner, mid + 0.01);

  const p1 = polarToCartesian(cx, cy, rO, safeSO);
  const p2 = polarToCartesian(cx, cy, rO, safeEO);
  const p3 = polarToCartesian(cx, cy, rI, safeEI);
  const p4 = polarToCartesian(cx, cy, rI, safeSI);

  const largeOuter = safeEO - safeSO > Math.PI ? 1 : 0;
  const largeInner = safeEI - safeSI > Math.PI ? 1 : 0;

  return [
    `M ${p1.x.toFixed(2)} ${p1.y.toFixed(2)}`,
    `A ${rO.toFixed(2)} ${rO.toFixed(2)} 0 ${largeOuter} 1 ${p2.x.toFixed(2)} ${p2.y.toFixed(2)}`,
    `L ${p3.x.toFixed(2)} ${p3.y.toFixed(2)}`,
    `A ${rI.toFixed(2)} ${rI.toFixed(2)} 0 ${largeInner} 0 ${p4.x.toFixed(2)} ${p4.y.toFixed(2)}`,
    "Z",
  ].join(" ");
}

export function HomeMetricsCard({
  summary,
  hideAmounts,
  onOpenMetrics,
}: {
  summary: MetricsSummary;
  hideAmounts: boolean;
  onOpenMetrics: () => void;
}) {
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const selected = useMemo(
    () => (selectedId ? summary.categories.find((c) => c.id === selectedId) ?? null : null),
    [selectedId, summary.categories],
  );

  const top = summary.categories[0] ?? null;
  const primaryAmount = hideAmounts
    ? "•••••"
    : formatWholePeso(selected ? selected.total : summary.grandTotal);
  const companion = selected
    ? `${selected.name} · ${Math.round(selected.pct)}% (${selected.count})`
    : top
      ? ""
      : "No expenses yet";

  const legendItems = summary.categories.slice(0, 3);
  const extraCount = summary.categories.length - legendItems.length;

  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>Metrics</CardTitle>
        <div className="flex items-center gap-2">
          <span className="text-xs font-semibold text-muted-foreground">
            {summary.monthLabel}
          </span>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-my-1.5 -mr-2"
            aria-label="View metrics"
            onClick={onOpenMetrics}
          >
            <ChevronRight className="size-4" />
          </Button>
        </div>
      </CardHeader>

      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-0.5">
          <span className="tabular-nums text-2xl font-semibold leading-none tracking-tight text-foreground">
            {primaryAmount}
          </span>
          <span className="tabular-nums text-xs font-medium text-muted-foreground">
            {companion}
          </span>
        </div>

        {summary.categories.length > 0 ? (
          <>
            <div className="flex w-full items-center gap-1">
              {summary.categories.map((cat) => {
                const isDimmed = selected !== null && selected.id !== cat.id;
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() =>
                      setSelectedId((curr) => (curr === cat.id ? null : cat.id))
                    }
                    className="h-3.5 min-w-[10px] cursor-pointer rounded-[5px] transition-opacity outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                    style={{
                      flex: `${cat.total} 1 0%`,
                      backgroundColor: cat.color,
                      opacity: isDimmed ? 0.24 : 1,
                    }}
                    title={
                      hideAmounts
                        ? `${cat.name}: •••••`
                        : `${cat.name}: ${formatPesoCompact(cat.total)} (${Math.round(cat.pct)}%)`
                    }
                    aria-label={`${cat.name}: ${Math.round(cat.pct)}%`}
                  />
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
              {legendItems.map((cat) => {
                const isSelected = selected?.id === cat.id;
                const isDimmed = selected !== null && !isSelected;
                return (
                  <button
                    key={`legend-${cat.id}`}
                    type="button"
                    onClick={() =>
                      setSelectedId((curr) => (curr === cat.id ? null : cat.id))
                    }
                    className={`inline-flex cursor-pointer items-center gap-1.5 rounded-sm text-xs transition-opacity outline-none focus-visible:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                      isSelected
                        ? "font-semibold text-foreground"
                        : "font-medium text-muted-foreground"
                    }`}
                    style={{ opacity: isDimmed ? 0.45 : 1 }}
                  >
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: cat.color }}
                    />
                    <span>{cat.name}</span>
                  </button>
                );
              })}
              {extraCount > 0 && (
                <span className="text-xs font-medium text-muted-foreground">
                  +{extraCount} more
                </span>
              )}
            </div>
          </>
        ) : (
          <p className="py-1 text-sm text-muted-foreground">
            Log an expense to see category metrics.
          </p>
        )}
      </div>
    </Card>
  );
}

export function MetricsViewContent({
  summary,
  hideAmounts,
  onSelectMonth,
  onSelectTransaction,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
}: {
  summary: MetricsSummary;
  hideAmounts: boolean;
  onSelectMonth: (monthKey: string) => void;
  onSelectTransaction: (tx: Transaction) => void;
  onAddCategory?: (name: string) => void | Promise<void>;
  onRenameCategory?: (oldName: string, newName: string) => void | Promise<void>;
  onDeleteCategory?: (name: string) => void | Promise<void>;
}) {
  const [selectedCatId, setSelectedCatId] = useState<string | null>(null);
  const [isManageOpen, setIsManageOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState("");
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  const selectedCat = useMemo(
    () =>
      selectedCatId
        ? summary.categories.find((c) => c.id === selectedCatId) ?? null
        : null,
    [selectedCatId, summary.categories],
  );

  const size = 208;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size / 2 - 5;
  const rInner = rOuter - 27;
  const gapPx = 5.5;
  const halfGapAngle = gapPx / 2 / rOuter;
  const cornerR = 6;

  const wedges = useMemo(() => {
    if (summary.grandTotal <= 0 || summary.categories.length === 0) return [];
    const maxWedges = 6;
    const hasOverflow = summary.categories.length > maxWedges;
    const ringItems = hasOverflow
      ? [
          ...summary.categories.slice(0, maxWedges - 1).map((cat) => ({
            id: cat.id,
            name: cat.name,
            total: cat.total,
            pct: cat.pct,
            color: cat.color,
            isOther: false,
            memberIds: new Set([cat.id]),
          })),
          {
            id: "__other_ring__",
            name: "Other",
            total: summary.categories
              .slice(maxWedges - 1)
              .reduce((sum, c) => sum + c.total, 0),
            pct: summary.categories
              .slice(maxWedges - 1)
              .reduce((sum, c) => sum + c.pct, 0),
            color: METRIC_VARS[maxWedges - 1],
            isOther: true,
            memberIds: new Set(summary.categories.slice(maxWedges - 1).map((c) => c.id)),
          },
        ]
      : summary.categories.map((cat) => ({
          id: cat.id,
          name: cat.name,
          total: cat.total,
          pct: cat.pct,
          color: cat.color,
          isOther: false,
          memberIds: new Set([cat.id]),
        }));

    let cursor = -Math.PI / 2;
    const isSingle = ringItems.length === 1;
    return ringItems.map((item) => {
      const sweep = (item.total / summary.grandTotal) * Math.PI * 2;
      const start = isSingle ? cursor + 0.02 : cursor + halfGapAngle;
      const end = isSingle ? cursor + Math.PI * 2 - 0.02 : cursor + sweep - halfGapAngle;
      cursor += sweep;
      return {
        cat: item,
        path: buildRoundedWedgePath(cx, cy, rInner, rOuter, start, end, cornerR),
      };
    });
  }, [summary.categories, summary.grandTotal, cx, cy, rInner, rOuter, halfGapAngle]);

  const gridRows: CategoryMetric[][] = [];
  for (let i = 0; i < summary.categories.length; i += 2) {
    gridRows.push(summary.categories.slice(i, i + 2));
  }

  const maxDay = Math.max(...summary.daily.map((d) => d.total), 1);
  const chartHeight = 112;
  const avgBottom = Math.min(chartHeight - 4, Math.round((summary.dailyAvg / maxDay) * chartHeight));

  const centerTitle = selectedCat ? selectedCat.name : "Total expenses";
  const centerValue = hideAmounts
    ? "•••••"
    : formatWholePeso(selectedCat ? selectedCat.total : summary.grandTotal);
  const centerSub = selectedCat
    ? `${Math.round(selectedCat.pct)}% · ${selectedCat.count} ${
        selectedCat.count === 1 ? "entry" : "entries"
      }`
    : `${summary.categories.length} ${
        summary.categories.length === 1 ? "category" : "categories"
      }`;

  return (
    <div className="flex flex-col gap-4">
      {/* Month Switcher */}
      <div className="flex items-center justify-between gap-2">
        {summary.availableMonths.length > 1 ? (
          <ToggleGroup<string>
            value={[summary.monthKey]}
            onValueChange={(next) => {
              const picked = next[0];
              if (picked) {
                setSelectedCatId(null);
                onSelectMonth(picked);
              }
            }}
            aria-label="Select month"
          >
            {summary.availableMonths.slice(0, 4).map((m) => (
              <ToggleGroupItem key={m.key} value={m.key}>
                {m.shortLabel}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        ) : (
          <span className="text-xs font-semibold text-foreground">
            {summary.monthLabel}
          </span>
        )}
        <span className="text-xs font-medium text-muted-foreground">
          {summary.yearLabel}
        </span>
      </div>

      {/* Breakdown Card: Donut + 2-col vertical-pill grid */}
      <Card className="gap-3.5">
        <CardHeader>
          <CardTitle>Spending breakdown</CardTitle>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-my-1.5 -mr-2"
            aria-label="Manage categories"
            onClick={() => {
              setEditingCatId(null);
              setConfirmDeleteCatId(null);
              setIsManageOpen(true);
            }}
          >
            <Settings className="size-4" />
          </Button>
        </CardHeader>
        {summary.categories.length > 0 ? (
          <>
            <div
              className="relative mx-auto flex items-center justify-center"
              style={{ width: size, height: size }}
            >
              <svg
                width={size}
                height={size}
                viewBox={`0 0 ${size} ${size}`}
                role="img"
                aria-label="Spending breakdown donut chart"
              >
                {wedges.map(({ cat, path }) => {
                  const isDimmed = selectedCat !== null && !cat.memberIds.has(selectedCat.id);
                  return (
                    <path
                      key={cat.id}
                      d={path}
                      role={cat.isOther ? undefined : "button"}
                      tabIndex={cat.isOther ? undefined : 0}
                      aria-label={`${cat.name}: ${Math.round(cat.pct)}%`}
                      fill={cat.color}
                      stroke={cat.color}
                      strokeWidth={cornerR * 2}
                      strokeLinejoin="round"
                      opacity={isDimmed ? 0.22 : 1}
                      className={`transition-opacity outline-none ${
                        cat.isOther
                          ? ""
                          : "cursor-pointer hover:opacity-85 focus-visible:opacity-85 focus-visible:stroke-foreground"
                      }`}
                      onClick={() => {
                        if (cat.isOther) return;
                        setSelectedCatId((curr) => (curr === cat.id ? null : cat.id));
                      }}
                      onKeyDown={(e) => {
                        if (cat.isOther) return;
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelectedCatId((curr) => (curr === cat.id ? null : cat.id));
                        }
                      }}
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-8 text-center">
                <span className="truncate max-w-full text-xs font-medium text-muted-foreground">
                  {centerTitle}
                </span>
                <span className="tabular-nums mt-0.5 text-2xl font-semibold leading-tight tracking-tight text-foreground">
                  {centerValue}
                </span>
                <span className="tabular-nums mt-0.5 text-xs text-muted-foreground">
                  {centerSub}
                </span>
              </div>
            </div>

            <div className="flex flex-col pt-2">
              {gridRows.map((pair, rowIdx) => {
                const isLast = rowIdx === gridRows.length - 1;
                return (
                  <div
                    key={`row-${rowIdx}`}
                    className={`grid grid-cols-2 gap-x-5 ${
                      !isLast ? "border-b border-border pb-2.5" : ""
                    } ${rowIdx > 0 ? "pt-2.5" : ""}`}
                  >
                    {pair.map((cat) => {
                      const isSelected = selectedCat?.id === cat.id;
                      const isDimmed = selectedCat !== null && !isSelected;
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() =>
                            setSelectedCatId((curr) =>
                              curr === cat.id ? null : cat.id,
                            )
                          }
                          className={`-mx-1.5 flex cursor-pointer items-center justify-between gap-2 rounded-md px-1.5 py-1.5 text-left transition-colors outline-none hover:bg-secondary focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring ${
                            isSelected ? "bg-secondary" : ""
                          }`}
                          style={{ opacity: isDimmed ? 0.4 : 1 }}
                        >
                          <div className="flex min-w-0 items-center gap-2">
                            <span
                              className="h-6 w-1 shrink-0 rounded-full"
                              style={{ backgroundColor: cat.color }}
                            />
                            <div className="min-w-0 leading-tight">
                              <div
                                className={`truncate text-xs font-medium ${
                                  isSelected
                                    ? "text-foreground"
                                    : "text-muted-foreground"
                                }`}
                              >
                                {cat.name}
                              </div>
                              <div className="tabular-nums text-xs text-muted-foreground">
                                {Math.round(cat.pct)}%
                              </div>
                            </div>
                          </div>
                          <span className="tabular-nums shrink-0 text-xs font-semibold text-foreground">
                            {hideAmounts ? "•••" : formatWholePeso(cat.total)}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </div>
          </>
        ) : (
          <p className="py-6 text-center text-sm text-muted-foreground">
            No expenses recorded for {summary.monthLabel}.
          </p>
        )}
      </Card>

      {/* Filtered Category Entries */}
      {selectedCat && (
        <Card className="gap-3">
          <CardHeader>
            <div className="flex min-w-0 items-center gap-2">
              <span
                className="h-3.5 w-1 shrink-0 rounded-full"
                style={{ backgroundColor: selectedCat.color }}
              />
              <CardTitle className="truncate">{selectedCat.name}</CardTitle>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <span className="tabular-nums text-xs font-semibold text-muted-foreground">
                {selectedCat.count} {selectedCat.count === 1 ? "entry" : "entries"} ·{" "}
                {hideAmounts ? "•••••" : formatWholePeso(selectedCat.total)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="-my-1.5 -mr-2"
                aria-label="Clear filter"
                onClick={() => setSelectedCatId(null)}
              >
                <X className="size-4" />
              </Button>
            </div>
          </CardHeader>

          <div className="flex flex-col gap-0.5">
            {selectedCat.entries.map((tx) => (
              <TransactionRow
                key={`metric-tx-${tx.row}`}
                tx={tx}
                onSelect={onSelectTransaction}
                hideAmounts={hideAmounts}
                showStatus={false}
                showCategory={false}
              />
            ))}
          </div>
        </Card>
      )}

      {/* Daily Spending Card (Simple + Avg) */}
      {!selectedCat && summary.categories.length > 0 && (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle>Daily spending</CardTitle>
            <span className="tabular-nums text-xs font-semibold text-muted-foreground">
              {hideAmounts ? "•••••" : `Avg ${formatWholePeso(summary.dailyAvg)} / day`}
            </span>
          </CardHeader>

          <div className="relative pt-1">
            {summary.dailyAvg > 0 && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute right-0 left-0 border-t border-dashed border-[var(--ink-3)] opacity-55"
                style={{ bottom: avgBottom + 24 }}
              />
            )}
            <div className="flex items-end gap-1.5">
              {summary.daily.map((day) => {
                const height =
                  day.total > 0
                    ? Math.max(10, Math.round((day.total / maxDay) * chartHeight))
                    : 4;
                return (
                  <div
                    key={day.dateIso}
                    className="flex min-w-0 flex-1 flex-col items-center justify-end gap-2"
                  >
                    <div
                      className="flex w-full items-end justify-center"
                      style={{ height: chartHeight }}
                    >
                      <div
                        className="w-full rounded-[6px]"
                        style={{
                          height,
                          backgroundColor: day.isHighlight
                            ? "var(--metric-1)"
                            : day.total > 0
                              ? "var(--accent)"
                              : "var(--secondary)",
                        }}
                        title={
                          hideAmounts
                            ? `${day.label}: •••••`
                            : `${day.label}: ${formatPesoCompact(day.total)}`
                        }
                      />
                    </div>
                    <span
                      className={`text-xs ${
                        day.isHighlight
                          ? "font-semibold text-foreground"
                          : "font-medium text-muted-foreground"
                      }`}
                    >
                      {day.label}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        </Card>
      )}

      {/* Manage Categories Dialog */}
      <Dialog open={isManageOpen} onOpenChange={setIsManageOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>Manage categories</DialogTitle>
            <DialogDescription>
              Add, rename, or remove categories used in expenses.
            </DialogDescription>
          </DialogHeader>

          <form
            className="flex items-stretch gap-2"
            onSubmit={async (e) => {
              e.preventDefault();
              const trimmed = newCategoryName.trim();
              if (!trimmed) return;
              await onAddCategory?.(trimmed);
              setNewCategoryName("");
            }}
          >
            <Input
              value={newCategoryName}
              onChange={(e) => setNewCategoryName(e.target.value)}
              placeholder="New category name"
              className="min-w-0 flex-1"
            />
            <Button type="submit" size="default">
              <Plus className="size-4" />
              Add
            </Button>
          </form>

          <div className="max-h-72 divide-y divide-border overflow-y-auto pr-1">
            {summary.categories.length === 0 ? (
              <p className="py-4 text-center text-sm text-muted-foreground">
                No categories yet.
              </p>
            ) : (
              summary.categories.map((cat) => {
                const isEditing = editingCatId === cat.id;
                const isConfirmingDelete = confirmDeleteCatId === cat.id;
                return (
                  <div
                    key={cat.id}
                    className="flex items-center justify-between gap-2 py-2.5"
                  >
                    {isEditing ? (
                      <>
                        <Input
                          autoFocus
                          value={editingCatName}
                          onChange={(e) => setEditingCatName(e.target.value)}
                          onKeyDown={async (e) => {
                            if (e.key === "Escape") {
                              e.preventDefault();
                              setEditingCatId(null);
                            } else if (e.key === "Enter") {
                              e.preventDefault();
                              const nextName = editingCatName.trim();
                              if (nextName && nextName !== cat.name) {
                                await onRenameCategory?.(cat.name, nextName);
                              }
                              setEditingCatId(null);
                            }
                          }}
                          className="min-w-0 flex-1 focus-visible:ring-inset"
                          aria-label={`Rename ${cat.name}`}
                        />
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            size="icon"
                            aria-label="Save category name"
                            onClick={async () => {
                              const nextName = editingCatName.trim();
                              if (nextName && nextName !== cat.name) {
                                await onRenameCategory?.(cat.name, nextName);
                              }
                              setEditingCatId(null);
                            }}
                          >
                            <Check className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="icon"
                            aria-label="Cancel rename"
                            onClick={() => setEditingCatId(null)}
                          >
                            <X className="size-4" />
                          </Button>
                        </div>
                      </>
                    ) : isConfirmingDelete ? (
                      <>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-foreground">
                            Delete &ldquo;{cat.name}&rdquo;?
                          </div>
                          {cat.count > 0 && (
                            <div className="text-xs text-muted-foreground">
                              {cat.count} {cat.count === 1 ? "entry" : "entries"} → Uncategorized
                            </div>
                          )}
                        </div>
                        <div className="flex shrink-0 items-center gap-1.5">
                          <Button
                            type="button"
                            variant="outline"
                            size="default"
                            onClick={() => setConfirmDeleteCatId(null)}
                          >
                            Cancel
                          </Button>
                          <Button
                            type="button"
                            variant="destructive"
                            size="default"
                            onClick={async () => {
                              await onDeleteCategory?.(cat.name);
                              if (selectedCatId === cat.id) setSelectedCatId(null);
                              setConfirmDeleteCatId(null);
                            }}
                          >
                            Delete
                          </Button>
                        </div>
                      </>
                    ) : (
                      <>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-medium text-foreground">
                            {cat.name}
                          </div>
                          <div className="text-xs text-muted-foreground">
                            {cat.count} {cat.count === 1 ? "entry" : "entries"}
                          </div>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            aria-label={`Rename ${cat.name}`}
                            onClick={() => {
                              setConfirmDeleteCatId(null);
                              setEditingCatId(cat.id);
                              setEditingCatName(cat.name);
                            }}
                          >
                            <Pencil className="size-4" />
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="icon"
                            className="text-muted-foreground hover:text-destructive"
                            aria-label={`Delete ${cat.name}`}
                            onClick={() => {
                              setEditingCatId(null);
                              setConfirmDeleteCatId(cat.id);
                            }}
                          >
                            <Trash2 className="size-4" />
                          </Button>
                        </div>
                      </>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <div className="flex justify-end">
            <Button
              type="button"
              variant="outline"
              size="default"
              onClick={() => setIsManageOpen(false)}
            >
              Done
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
