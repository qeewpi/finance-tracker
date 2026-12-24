import { useMemo, useState } from "react";
import { Check, ChevronDown, ChevronRight, Pencil, Plus, Settings, Trash2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { MetricAmount } from "@/components/finance/MetricAmount";
import {
  TransactionFilterStrip,
  type TransactionStatusFilter,
} from "@/components/finance/TransactionFilterStrip";
import {
  TransactionPagination,
  TRANSACTIONS_PAGE_SIZE,
} from "@/components/finance/TransactionPagination";
import { TransactionRow } from "@/components/finance/TransactionRow";
import { formatPesoCompact, formatWholePeso } from "@/lib/gas";
import type { SourceItem, Transaction } from "@/types/finance";

const METRIC_VARS = [
  "var(--metric-1)",
  "var(--metric-2)",
  "var(--metric-3)",
  "var(--metric-4)",
  "var(--metric-5)",
  "var(--metric-6)",
  "var(--metric-7)",
  "var(--metric-8)",
  "var(--metric-9)",
  "var(--metric-10)",
  "var(--metric-11)",
  "var(--metric-12)",
] as const;

const INITIAL_VISIBLE_CATEGORIES = 6;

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
  const safeSO = Math.min(startAngle + padOuter, mid - 0.001);
  const safeEO = Math.max(endAngle - padOuter, mid + 0.001);
  const safeSI = Math.min(startAngle + padInner, mid - 0.001);
  const safeEI = Math.max(endAngle - padInner, mid + 0.001);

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
          <MetricAmount className="leading-none">
            {primaryAmount}
          </MetricAmount>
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

export type SpendingRange = "D" | "W" | "M" | "Y";

interface SpendingBarBucket {
  id: string;
  label: string;
  fullLabel: string;
  total: number;
  entries: Transaction[];
}

function parseHourFromTimeIso(timeIso: string): number {
  if (!timeIso) return 12;
  const m = /^(\d{1,2}):(\d{2})/.exec(timeIso.trim());
  if (!m) return 12;
  const h = Number(m[1]);
  return Number.isFinite(h) && h >= 0 && h <= 23 ? h : 12;
}

function formatAxisPeso(amount: number): string {
  if (amount <= 0) return "₱0";
  if (amount >= 1000) {
    const k = amount / 1000;
    return `₱${k % 1 === 0 ? k.toFixed(0) : k.toFixed(1)}k`;
  }
  return `₱${Math.round(amount)}`;
}

function getNiceMax(maxValue: number): number {
  if (maxValue <= 0) return 1000;
  const mag = Math.pow(10, Math.floor(Math.log10(maxValue)));
  const norm = maxValue / mag;
  let nice = 1;
  if (norm <= 1) nice = 1;
  else if (norm <= 2) nice = 2;
  else if (norm <= 4) nice = 4;
  else if (norm <= 6) nice = 6;
  else nice = 10;
  return nice * mag;
}

function formatShortMonthDay(date: Date): string {
  return `${MONTH_SHORT[date.getMonth()]} ${date.getDate()}`;
}

function SpendingChartCard({
  transactions,
  todayIso,
  monthKey,
  hideAmounts,
  range,
  onRangeChange,
  selectedId,
  onSelectedIdChange,
  onSelectTransaction,
}: {
  transactions: Transaction[];
  todayIso: string;
  monthKey: string;
  hideAmounts: boolean;
  range: SpendingRange;
  onRangeChange: (range: SpendingRange) => void;
  selectedId: string | null;
  onSelectedIdChange: (id: string | null) => void;
  onSelectTransaction: (tx: Transaction) => void;
}) {

  const [statusFilter, setStatusFilter] = useState<TransactionStatusFilter>("All");
  const [typeFilters, setTypeFilters] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);

  const expenses = useMemo(
    () => transactions.filter((tx) => tx.type === "Expense" && tx.amount > 0 && tx.dateIso),
    [transactions],
  );

  const anchorDate = useMemo(() => {
    const iso =
      todayIso && (!monthKey || todayIso.startsWith(monthKey))
        ? todayIso
        : expenses
            .filter((tx) => !monthKey || tx.dateIso.startsWith(monthKey))
            .map((tx) => tx.dateIso)
            .sort()
            .pop() || todayIso;
    return (iso && parseIsoDate(iso)) || new Date();
  }, [todayIso, monthKey, expenses]);

  const chartData = useMemo(() => {
    const anchorIso = toIsoDate(anchorDate);
    const activeYear = monthKey ? Number(monthKey.slice(0, 4)) : anchorDate.getFullYear();
    const activeMonthIdx = monthKey ? Number(monthKey.slice(5, 7)) - 1 : anchorDate.getMonth();

    const sortEntries = (list: Transaction[]) =>
      [...list].sort((a, b) => b.dateIso.localeCompare(a.dateIso) || b.row - a.row);

    if (range === "D") {
      const dayExpenses = expenses.filter((tx) => tx.dateIso === anchorIso);
      const dayTotal = dayExpenses.reduce((sum, tx) => sum + tx.amount, 0);
      const buckets: SpendingBarBucket[] = [];

      for (let h = 0; h < 24; h++) {
        const hourLabel =
          h === 0 ? "12a" : h === 6 ? "6a" : h === 12 ? "12p" : h === 18 ? "6p" : "";
        const displayHour =
          h === 0 ? "12 AM" : h < 12 ? `${h} AM` : h === 12 ? "12 PM" : `${h - 12} PM`;
        buckets.push({
          id: `h${h}`,
          label: hourLabel,
          fullLabel: `${formatShortMonthDay(anchorDate)} · ${displayHour}`,
          total: 0,
          entries: [],
        });
      }

      for (const tx of dayExpenses) {
        const h = parseHourFromTimeIso(tx.timeIso);
        buckets[h].total += tx.amount;
        buckets[h].entries.push(tx);
      }
      buckets.forEach((b) => {
        b.entries = sortEntries(b.entries);
      });
      return {
        metricLabel: "Day total",
        metricValue: dayTotal,
        metricSub: `${DAY_SHORT[anchorDate.getDay()]}, ${formatShortMonthDay(anchorDate)}`,
        buckets,
      };
    }

    if (range === "W") {
      // Monday-start week containing anchorDate
      const dow = anchorDate.getDay();
      const offsetToMon = dow === 0 ? -6 : 1 - dow;
      const monday = new Date(
        anchorDate.getFullYear(),
        anchorDate.getMonth(),
        anchorDate.getDate() + offsetToMon,
      );
      const sunday = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + 6);
      const buckets: SpendingBarBucket[] = [];
      let weekTotal = 0;

      for (let i = 0; i < 7; i++) {
        const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
        const iso = toIsoDate(d);
        const entries = sortEntries(expenses.filter((tx) => tx.dateIso === iso));
        const total = entries.reduce((sum, tx) => sum + tx.amount, 0);
        weekTotal += total;
        buckets.push({
          id: iso,
          label: DAY_SHORT[d.getDay()],
          fullLabel: `${DAY_SHORT[d.getDay()]}, ${formatShortMonthDay(d)}`,
          total,
          entries,
        });
      }

      const elapsedDays =
        todayIso && todayIso >= toIsoDate(monday) && todayIso <= toIsoDate(sunday)
          ? Math.max(1, ((anchorDate.getDay() + 6) % 7) + 1)
          : 7;

      return {
        metricLabel: "Daily average",
        metricValue: weekTotal / elapsedDays,
        metricSub: `This Week · ${formatShortMonthDay(monday)} – ${formatShortMonthDay(sunday)}`,
        buckets,
      };
    }

    if (range === "M") {
      const mKey =
        monthKey ||
        `${activeYear}-${String(activeMonthIdx + 1).padStart(2, "0")}`;
      const daysInMonth = new Date(activeYear, activeMonthIdx + 1, 0).getDate();
      const monthExpenses = expenses.filter((tx) => tx.dateIso.startsWith(mKey));
      const monthTotal = monthExpenses.reduce((sum, tx) => sum + tx.amount, 0);
      const buckets: SpendingBarBucket[] = [];

      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${mKey}-${String(d).padStart(2, "0")}`;
        const entries = sortEntries(monthExpenses.filter((tx) => tx.dateIso === iso));
        const total = entries.reduce((sum, tx) => sum + tx.amount, 0);
        const showLabel = d === 1 || d === 8 || d === 15 || d === 22 || d === 29;
        buckets.push({
          id: iso,
          label: showLabel ? String(d) : "",
          fullLabel: `${MONTH_SHORT[activeMonthIdx]} ${d}, ${activeYear}`,
          total,
          entries,
        });
      }

      const daysElapsed = getDaysElapsed(mKey, todayIso, daysInMonth);
      return {
        metricLabel: "Daily average",
        metricValue: monthTotal / daysElapsed,
        metricSub: `${MONTH_LONG[activeMonthIdx]} ${activeYear}`,
        buckets,
      };
    }

    // range === "Y"
    const yearStr = String(activeYear);
    const yearExpenses = expenses.filter((tx) => tx.dateIso.startsWith(`${yearStr}-`));
    const yearTotal = yearExpenses.reduce((sum, tx) => sum + tx.amount, 0);
    const buckets: SpendingBarBucket[] = [];
    let activeMonthsCount = 0;

    for (let m = 0; m < 12; m++) {
      const mKey = `${yearStr}-${String(m + 1).padStart(2, "0")}`;
      const entries = sortEntries(yearExpenses.filter((tx) => tx.dateIso.startsWith(mKey)));
      const total = entries.reduce((sum, tx) => sum + tx.amount, 0);
      if (total > 0) activeMonthsCount += 1;
      buckets.push({
        id: mKey,
        label: MONTH_SHORT[m].slice(0, 1),
        fullLabel: `${MONTH_LONG[m]} ${yearStr}`,
        total,
        entries,
      });
    }

    return {
      metricLabel: "Monthly average",
      metricValue: yearTotal / Math.max(1, activeMonthsCount),
      metricSub: `${yearStr} · Jan – Dec`,
      buckets,
    };
  }, [range, anchorDate, monthKey, expenses, todayIso]);

  const rawMax = Math.max(0, ...chartData.buckets.map((b) => b.total));
  const yMax = getNiceMax(rawMax);
  const yMid = yMax / 2;
  const chartHeight = 148;

  const selectedBucket = useMemo(
    () =>
      selectedId
        ? chartData.buckets.find((b) => b.id === selectedId) ?? null
        : null,
    [selectedId, chartData.buckets],
  );

  const selectedBucketAllEntries = useMemo(() => {
    if (!selectedBucket) return [];
    const anchorIso = toIsoDate(anchorDate);
    const matching = transactions.filter((tx) => {
      if (!tx.dateIso) return false;
      if (range === "D") {
        const hour = Number(selectedBucket.id.slice(1));
        return tx.dateIso === anchorIso && parseHourFromTimeIso(tx.timeIso) === hour;
      }
      if (range === "W" || range === "M") {
        return tx.dateIso === selectedBucket.id;
      }
      return tx.dateIso.startsWith(selectedBucket.id);
    });
    return matching.sort((a, b) => b.dateIso.localeCompare(a.dateIso) || b.row - a.row);
  }, [selectedBucket, transactions, range, anchorDate]);

  const filteredBucketEntries = useMemo(() => {
    return selectedBucketAllEntries.filter((tx) => {
      if (statusFilter === "Pending" && tx.status !== "Pending") {
        return false;
      }
      if (typeFilters.length > 0 && !typeFilters.includes(tx.type)) {
        return false;
      }
      return true;
    });
  }, [selectedBucketAllEntries, statusFilter, typeFilters]);

  const filteredBucketTotal = useMemo(
    () => filteredBucketEntries.reduce((sum, tx) => sum + tx.amount, 0),
    [filteredBucketEntries],
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredBucketEntries.length / TRANSACTIONS_PAGE_SIZE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * TRANSACTIONS_PAGE_SIZE;
  const pageEnd = Math.min(
    pageStart + TRANSACTIONS_PAGE_SIZE,
    filteredBucketEntries.length,
  );
  const visibleBucketEntries = useMemo(
    () => filteredBucketEntries.slice(pageStart, pageEnd),
    [filteredBucketEntries, pageStart, pageEnd],
  );

  return (
    <>
      <Card className="gap-4">
        <div className="space-y-3">
          <CardHeader>
            <CardTitle>Daily spending</CardTitle>
          </CardHeader>

          <ToggleGroup
            value={[range]}
            onValueChange={(nextValues) => {
              const next = nextValues[nextValues.length - 1] as SpendingRange | undefined;
              if (next) {
                onRangeChange(next);
                onSelectedIdChange(null);
              }
            }}
            aria-label="Spending range"
            className="grid w-full grid-cols-4"
          >
            {(["D", "W", "M", "Y"] as const).map((key) => (
              <ToggleGroupItem key={key} value={key} className="w-full">
                {key}
              </ToggleGroupItem>
            ))}
          </ToggleGroup>
        </div>

        <div className="space-y-0.5">
          <div className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {chartData.metricLabel}
          </div>
          <MetricAmount className="block text-[var(--metric-1)]">
            {hideAmounts ? "•••••" : formatWholePeso(chartData.metricValue)}
          </MetricAmount>
          <div className="text-xs font-medium text-muted-foreground">
            {chartData.metricSub}
          </div>
        </div>

        <div className="relative flex items-end gap-2 pt-1">
          <div className="relative min-w-0 flex-1">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 top-0 bottom-6 flex flex-col justify-between"
            >
              <div className="border-t border-dashed border-border" />
              <div className="border-t border-dashed border-border" />
              <div className="border-t border-border" />
            </div>

            <div className="relative z-10 flex items-end">
              {chartData.buckets.map((bucket) => {
                const isSelected = selectedId === bucket.id;
                const isDimmed = selectedId !== null && !isSelected;
                const height =
                  bucket.total > 0
                    ? Math.max(8, Math.round((bucket.total / yMax) * chartHeight))
                    : 0;
                return (
                  <button
                    key={bucket.id}
                    type="button"
                    onClick={() =>
                      onSelectedIdChange(selectedId === bucket.id ? null : bucket.id)
                    }
                    aria-label={`${bucket.fullLabel}: ${
                      hideAmounts ? "hidden" : formatPesoCompact(bucket.total)
                    }`}
                    aria-pressed={isSelected}
                    className="group flex min-w-0 flex-1 cursor-pointer flex-col items-center justify-end gap-1.5 rounded-sm outline-none focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
                  >
                    <div
                      className="flex w-full items-end justify-center"
                      style={{ height: chartHeight }}
                    >
                      {height > 0 && (
                        <div
                          className="w-[65%] rounded-t-[4px] transition-opacity group-hover:opacity-85"
                          style={{
                            height,
                            backgroundColor: "var(--metric-1)",
                            opacity: isDimmed ? 0.3 : 1,
                          }}
                        />
                      )}
                    </div>
                    <span
                      className={`h-3 text-xs leading-none whitespace-nowrap ${
                        isSelected
                          ? "font-semibold text-foreground"
                          : "font-medium text-muted-foreground"
                      }`}
                    >
                      {bucket.label}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          <div
            className="flex shrink-0 flex-col justify-between pb-4 text-right text-xs tabular-nums text-muted-foreground"
            style={{ height: chartHeight + 18 }}
          >
            <span>{hideAmounts ? "•••" : formatAxisPeso(yMax)}</span>
            <span>{hideAmounts ? "•••" : formatAxisPeso(yMid)}</span>
            <span>{hideAmounts ? "•••" : "₱0"}</span>
          </div>
        </div>
      </Card>

      {selectedBucket && (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="truncate">{selectedBucket.fullLabel}</CardTitle>
            <div className="flex shrink-0 items-center gap-2">
              <span className="tabular-nums text-xs font-semibold text-muted-foreground">
                {filteredBucketEntries.length}{" "}
                {filteredBucketEntries.length === 1 ? "entry" : "entries"} ·{" "}
                {hideAmounts ? "•••••" : formatWholePeso(filteredBucketTotal)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="-my-1.5 -mr-2"
                aria-label="Clear selection"
                onClick={() => onSelectedIdChange(null)}
              >
                <X className="size-4" />
              </Button>
            </div>
          </CardHeader>

          <TransactionFilterStrip
            statusFilter={statusFilter}
            onStatusFilterChange={(next) => {
              setStatusFilter(next);
              setCurrentPage(1);
            }}
            typeFilters={typeFilters}
            onTypeFiltersChange={(next) => {
              setTypeFilters(next);
              setCurrentPage(1);
            }}
          />

          {selectedBucketAllEntries.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No transactions recorded for this period.
            </p>
          ) : filteredBucketEntries.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              No matching transactions.
            </p>
          ) : (
            <div className="flex flex-col gap-0.5">
              {visibleBucketEntries.map((tx) => (
                <TransactionRow
                  key={`spending-tx-${tx.row}`}
                  tx={tx}
                  onSelect={onSelectTransaction}
                  hideAmounts={hideAmounts}
                  showStatus={false}
                  showCategory={true}
                />
              ))}
            </div>
          )}

          <TransactionPagination
            currentPage={safePage}
            totalItems={filteredBucketEntries.length}
            pageSize={TRANSACTIONS_PAGE_SIZE}
            onPageChange={setCurrentPage}
          />
        </Card>
      )}
    </>
  );
}

const MONTHLY_SALARY_KEY = "ft_monthly_salary";
const SAVINGS_GOAL_PCT = 20;

function readSavedMonthlySalary(): number {
  try {
    const raw = window.localStorage.getItem(MONTHLY_SALARY_KEY);
    const num = raw ? Number(raw) : 0;
    return Number.isFinite(num) && num > 0 ? num : 0;
  } catch {
    return 0;
  }
}

function CashFlowCard({
  transactions,
  sources,
  monthKey,
  hideAmounts,
}: {
  transactions: Transaction[];
  sources: SourceItem[];
  monthKey: string;
  hideAmounts: boolean;
}) {
  const [fixedSalary, setFixedSalary] = useState<number>(() => readSavedMonthlySalary());
  const [isGoalOpen, setIsGoalOpen] = useState(false);
  const [salaryDraft, setSalaryDraft] = useState("");

  const {
    income,
    expenses,
    savings,
    leftover,
    expPct,
    savPct,
    leftPct,
    expBarPct,
    savBarPct,
    leftBarPct,
    goalBase,
    diff,
    metGoal,
  } = useMemo(() => {
    let inc = 0;
    let exp = 0;
    for (const tx of transactions) {
      if (monthKey && (!tx.dateIso || !tx.dateIso.startsWith(monthKey))) continue;
      if (tx.amount <= 0) continue;
      if (tx.type === "Income") inc += tx.amount;
      else if (tx.type === "Expense") exp += tx.amount;
    }
    // TODO: Expound sources so Savings source types can have a transaction list of
    // their own (deposits/withdrawals) and derive monthly savings from those instead
    // of reading the current Savings source balances directly.
    const sav = sources.reduce(
      (sum, src) => (src.type === "Savings" ? sum + Math.max(0, src.currentBalance || 0) : sum),
      0,
    );
    const left = inc - exp;
    const ePct = inc > 0 ? Math.round((exp / inc) * 100) : 0;
    const lPct = inc > 0 ? Math.max(0, 100 - ePct) : 0;

    const base = fixedSalary > 0 ? fixedSalary : inc;
    const goalAmount = base * (SAVINGS_GOAL_PCT / 100);
    const sPct = base > 0 ? Math.round((sav / base) * 100) : 0;
    const d = sav - goalAmount;
    const met = base > 0 && sPct >= SAVINGS_GOAL_PCT;

    const barTotal = inc > 0 ? Math.max(inc, exp + sav) : Math.max(exp + sav, 1);
    const eBar = exp > 0 ? Math.max(4, Math.round((exp / barTotal) * 100)) : 0;
    const sBar = sav > 0 ? Math.max(4, Math.round((sav / barTotal) * 100)) : 0;
    const lBar = left > 0 ? Math.max(0, 100 - eBar - sBar) : 0;

    return {
      income: inc,
      expenses: exp,
      savings: sav,
      leftover: left,
      expPct: ePct,
      savPct: sPct,
      leftPct: lPct,
      expBarPct: eBar,
      savBarPct: sBar,
      leftBarPct: lBar,
      goalBase: base,
      diff: d,
      metGoal: met,
    };
  }, [transactions, sources, monthKey, fixedSalary]);

  const hasAny = income > 0 || expenses > 0 || savings > 0;
  if (!hasAny) return null;

  const savingsSub =
    goalBase <= 0
      ? "—"
      : diff === 0
        ? `${savPct}% · met`
        : diff > 0
          ? `${savPct}% · +${formatWholePeso(diff)}`
          : `${savPct}% · ${formatWholePeso(Math.abs(diff))} left`;

  const draftVal = Number(salaryDraft) || 0;

  return (
    <>
      <Card className="gap-3">
        <CardHeader>
          <div className="flex min-w-0 items-center gap-2">
            <CardTitle>Cash flow</CardTitle>
            {goalBase > 0 && (
              <span
                className={`tabular-nums rounded-full border px-2 py-0.5 text-xs font-medium ${
                  metGoal
                    ? "border-[var(--success-border)] bg-[var(--success-tint)] text-[var(--success)]"
                    : "border-border bg-muted text-muted-foreground"
                }`}
              >
                {hideAmounts ? "••%" : `${savPct}% saved`}
              </span>
            )}
          </div>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="-my-1.5 -mr-2"
            aria-label="Savings goal settings"
            onClick={() => {
              setSalaryDraft(fixedSalary > 0 ? String(fixedSalary) : "");
              setIsGoalOpen(true);
            }}
          >
            <Settings className="size-4" />
          </Button>
        </CardHeader>

        <div className="flex h-3 w-full items-center gap-1">
          {expBarPct > 0 && (
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${expBarPct}%`, backgroundColor: "var(--metric-1)" }}
            />
          )}
          {savBarPct > 0 && (
            <div
              className="h-full rounded-full transition-all"
              style={{ width: `${savBarPct}%`, backgroundColor: "var(--success)" }}
            />
          )}
          {leftBarPct > 0 && (
            <div
              className="h-full rounded-full bg-muted-foreground/35 transition-all"
              style={{ width: `${leftBarPct}%` }}
            />
          )}
        </div>

        <div className="flex flex-col pt-1">
          <div className="grid grid-cols-2 gap-x-5 border-b border-border pb-2.5">
            <div className="-mx-1.5 flex items-center justify-between gap-2 rounded-md px-1.5 py-1.5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-6 w-1 shrink-0 rounded-full bg-foreground" />
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-xs font-medium text-muted-foreground">
                    Income
                  </div>
                  <div className="text-xs text-muted-foreground">Total in</div>
                </div>
              </div>
              <span className="tabular-nums shrink-0 text-xs font-semibold text-foreground">
                {hideAmounts ? "•••" : formatWholePeso(income)}
              </span>
            </div>

            <div className="-mx-1.5 flex items-center justify-between gap-2 rounded-md px-1.5 py-1.5">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-6 w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: "var(--metric-1)" }}
                />
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-xs font-medium text-muted-foreground">
                    Expenses
                  </div>
                  <div className="tabular-nums text-xs text-muted-foreground">
                    {income > 0 ? `${expPct}%` : "—"}
                  </div>
                </div>
              </div>
              <span className="tabular-nums shrink-0 text-xs font-semibold text-foreground">
                {hideAmounts ? "•••" : formatWholePeso(expenses)}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-x-5 pt-2.5">
            <div className="-mx-1.5 flex items-center justify-between gap-2 rounded-md px-1.5 py-1.5">
              <div className="flex min-w-0 items-center gap-2">
                <span
                  className="h-6 w-1 shrink-0 rounded-full"
                  style={{ backgroundColor: "var(--success)" }}
                />
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-xs font-medium text-muted-foreground">
                    Savings
                  </div>
                  <div
                    className={`tabular-nums truncate text-xs ${
                      metGoal ? "text-[var(--success)]" : "text-muted-foreground"
                    }`}
                  >
                    {hideAmounts ? "••%" : savingsSub}
                  </div>
                </div>
              </div>
              <span className="tabular-nums shrink-0 text-xs font-semibold text-foreground">
                {hideAmounts ? "•••" : formatWholePeso(savings)}
              </span>
            </div>

            <div className="-mx-1.5 flex items-center justify-between gap-2 rounded-md px-1.5 py-1.5">
              <div className="flex min-w-0 items-center gap-2">
                <span className="h-6 w-1 shrink-0 rounded-full bg-muted-foreground/45" />
                <div className="min-w-0 leading-tight">
                  <div className="truncate text-xs font-medium text-muted-foreground">
                    Leftover
                  </div>
                  <div className="tabular-nums text-xs text-muted-foreground">
                    {income > 0 ? `${leftPct}%` : "—"}
                  </div>
                </div>
              </div>
              <span
                className={`tabular-nums shrink-0 text-xs font-semibold ${
                  leftover < 0 ? "text-destructive" : "text-foreground"
                }`}
              >
                {hideAmounts ? "•••" : formatWholePeso(leftover)}
              </span>
            </div>
          </div>
        </div>
      </Card>

      <Dialog open={isGoalOpen} onOpenChange={setIsGoalOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Savings goal</DialogTitle>
            <DialogDescription>
              Set your fixed monthly salary (excludes 13th month &amp; vouchers). Goal is 20% of this amount.
            </DialogDescription>
          </DialogHeader>

          <form
            className="space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              const next = Math.max(0, Number(salaryDraft) || 0);
              setFixedSalary(next);
              try {
                if (next > 0) window.localStorage.setItem(MONTHLY_SALARY_KEY, String(next));
                else window.localStorage.removeItem(MONTHLY_SALARY_KEY);
              } catch {
                // ignore storage errors
              }
              setIsGoalOpen(false);
            }}
          >
            <div className="space-y-1.5">
              <label
                htmlFor="cashflow-salary-input"
                className="text-xs font-medium text-foreground"
              >
                Monthly salary (₱)
              </label>
              <Input
                id="cashflow-salary-input"
                type="number"
                min="0"
                step="500"
                value={salaryDraft}
                onChange={(e) => setSalaryDraft(e.target.value)}
                placeholder="e.g. 60000"
                className="tabular-nums"
              />
              <p className="tabular-nums text-xs text-muted-foreground">
                20% savings goal = {formatWholePeso(draftVal * (SAVINGS_GOAL_PCT / 100))}
              </p>
            </div>

            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="default"
                onClick={() => setIsGoalOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" size="default">
                Save
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}

export function MetricsViewContent({
  summary,
  transactions,
  sources,
  todayIso,
  hideAmounts,
  selectedCatId,
  onSelectedCatIdChange,
  spendingRange,
  onSpendingRangeChange,
  selectedBucketId,
  onSelectedBucketIdChange,
  onSelectMonth,
  onSelectTransaction,
  onAddCategory,
  onRenameCategory,
  onDeleteCategory,
}: {
  summary: MetricsSummary;
  transactions: Transaction[];
  sources: SourceItem[];
  todayIso: string;
  hideAmounts: boolean;
  selectedCatId: string | null;
  onSelectedCatIdChange: (id: string | null) => void;
  spendingRange: SpendingRange;
  onSpendingRangeChange: (range: SpendingRange) => void;
  selectedBucketId: string | null;
  onSelectedBucketIdChange: (id: string | null) => void;
  onSelectMonth: (monthKey: string) => void;
  onSelectTransaction: (tx: Transaction) => void;
  onAddCategory?: (name: string) => void | Promise<void>;
  onRenameCategory?: (oldName: string, newName: string) => void | Promise<void>;
  onDeleteCategory?: (name: string) => void | Promise<void>;
}) {
  const [isManageOpen, setIsManageOpen] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editingCatName, setEditingCatName] = useState("");
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);

  const [catPage, setCatPage] = useState(1);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);

  const selectedCat = useMemo(
    () =>
      selectedCatId
        ? summary.categories.find((c) => c.id === selectedCatId) ?? null
        : null,
    [selectedCatId, summary.categories],
  );

  const catTotalPages = selectedCat
    ? Math.max(1, Math.ceil(selectedCat.entries.length / TRANSACTIONS_PAGE_SIZE))
    : 1;
  const safeCatPage = Math.min(catPage, catTotalPages);
  const catPageStart = (safeCatPage - 1) * TRANSACTIONS_PAGE_SIZE;
  const visibleCatEntries = useMemo(
    () =>
      selectedCat
        ? selectedCat.entries.slice(
            catPageStart,
            catPageStart + TRANSACTIONS_PAGE_SIZE,
          )
        : [],
    [selectedCat, catPageStart],
  );

  const size = 208;
  const cx = size / 2;
  const cy = size / 2;
  const rOuter = size / 2 - 5;
  const rInner = rOuter - 27;
  const gapPx = 4.5;

  const wedges = useMemo(() => {
    if (summary.grandTotal <= 0 || summary.categories.length === 0) return [];
    const items = summary.categories;
    const n = items.length;

    if (n === 1) {
      const cornerR = 6;
      return [
        {
          cat: items[0],
          cornerR,
          path: buildRoundedWedgePath(
            cx,
            cy,
            rInner,
            rOuter,
            -Math.PI / 2 + 0.02,
            -Math.PI / 2 + Math.PI * 2 - 0.02,
            cornerR,
          ),
        },
      ];
    }

    const gapAngle = gapPx / rOuter;
    const available = Math.max(0.5, Math.PI * 2 - n * gapAngle);
    const minSweep = Math.min(0.11, available / (n * 2));

    const raw = items.map((c) => (c.total / summary.grandTotal) * available);
    const floored = raw.map((a) => Math.max(minSweep, a));
    const sumFloored = floored.reduce((s, a) => s + a, 0);
    const excess = sumFloored - available;

    let sweeps = floored;
    if (excess > 0) {
      const reducible = floored.map((a) => Math.max(0, a - minSweep));
      const sumReducible = reducible.reduce((s, a) => s + a, 0);
      if (sumReducible > 0) {
        sweeps = floored.map((a, i) => a - (reducible[i] / sumReducible) * excess);
      }
    }

    let cursor = -Math.PI / 2 + gapAngle / 2;
    return items.map((item, idx) => {
      const sweep = sweeps[idx];
      const start = cursor;
      const end = cursor + sweep;
      cursor += sweep + gapAngle;
      const cornerR = Math.min(4.5, Math.max(2, (sweep * rInner) / 2.6));
      return {
        cat: item,
        cornerR,
        path: buildRoundedWedgePath(cx, cy, rInner, rOuter, start, end, cornerR),
      };
    });
  }, [summary.categories, summary.grandTotal, cx, cy, rInner, rOuter]);

  const primaryCategories = summary.categories.slice(0, INITIAL_VISIBLE_CATEGORIES);
  const extraCategories = summary.categories.slice(INITIAL_VISIBLE_CATEGORIES);
  const hasExtraCategories = extraCategories.length > 0;

  const primaryGridRows: CategoryMetric[][] = [];
  for (let i = 0; i < primaryCategories.length; i += 2) {
    primaryGridRows.push(primaryCategories.slice(i, i + 2));
  }

  const extraGridRows: CategoryMetric[][] = [];
  for (let i = 0; i < extraCategories.length; i += 2) {
    extraGridRows.push(extraCategories.slice(i, i + 2));
  }

  const handleSelectFromDonut = (catId: string, index: number) => {
    const nextId = selectedCatId === catId ? null : catId;
    onSelectedCatIdChange(nextId);
    if (nextId && index >= INITIAL_VISIBLE_CATEGORIES && !categoriesExpanded) {
      setCategoriesExpanded(true);
    }
  };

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
                onSelectedCatIdChange(null);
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

      {/* Cash Flow Card: Income vs Expenses vs Savings vs Leftover */}
      <CashFlowCard
        transactions={transactions}
        sources={sources}
        monthKey={summary.monthKey}
        hideAmounts={hideAmounts}
      />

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
                {wedges.map(({ cat, cornerR, path }, idx) => {
                  const isDimmed = selectedCat !== null && selectedCat.id !== cat.id;
                  return (
                    <path
                      key={cat.id}
                      d={path}
                      role="button"
                      tabIndex={0}
                      aria-label={`${cat.name}: ${Math.round(cat.pct)}%`}
                      fill={cat.color}
                      stroke={cat.color}
                      strokeWidth={cornerR * 2}
                      strokeLinejoin="round"
                      opacity={isDimmed ? 0.22 : 1}
                      className="cursor-pointer transition-opacity outline-none hover:opacity-85 focus-visible:opacity-85 focus-visible:stroke-foreground"
                      onClick={() => handleSelectFromDonut(cat.id, idx)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          handleSelectFromDonut(cat.id, idx);
                        }
                      }}
                    />
                  );
                })}
              </svg>
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-11 text-center">
                <span className="line-clamp-2 max-w-full text-xs font-medium leading-tight text-muted-foreground">
                  {centerTitle}
                </span>
                <MetricAmount className="mt-0.5">
                  {centerValue}
                </MetricAmount>
                <span className="tabular-nums mt-0.5 text-xs text-muted-foreground">
                  {centerSub}
                </span>
              </div>
            </div>

            <div className="flex flex-col pt-2">
              {primaryGridRows.map((pair, rowIdx) => {
                const isLast = rowIdx === primaryGridRows.length - 1;
                const showBottomBorder = !isLast || (hasExtraCategories && categoriesExpanded);
                return (
                  <div
                    key={`row-${rowIdx}`}
                    className={`grid grid-cols-2 gap-x-5 ${
                      showBottomBorder ? "border-b border-border pb-2.5" : ""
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
                            onSelectedCatIdChange(
                              selectedCatId === cat.id ? null : cat.id,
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

              {hasExtraCategories && (
                <Collapsible
                  open={categoriesExpanded}
                  onOpenChange={setCategoriesExpanded}
                >
                  <CollapsiblePanel>
                    {extraGridRows.map((pair, rowIdx) => {
                      const isLast = rowIdx === extraGridRows.length - 1;
                      return (
                        <div
                          key={`extra-row-${rowIdx}`}
                          className={`grid grid-cols-2 gap-x-5 pt-2.5 ${
                            !isLast ? "border-b border-border pb-2.5" : ""
                          }`}
                        >
                          {pair.map((cat) => {
                            const isSelected = selectedCat?.id === cat.id;
                            const isDimmed = selectedCat !== null && !isSelected;
                            return (
                              <button
                                key={cat.id}
                                type="button"
                                onClick={() =>
                                  onSelectedCatIdChange(
                                    selectedCatId === cat.id ? null : cat.id,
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
                  </CollapsiblePanel>

                  <div className="mt-2.5 border-t border-border pt-2.5">
                    <CollapsibleTrigger className="px-2 py-2 text-xs font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground">
                      <span>
                        {categoriesExpanded
                          ? "Show less"
                          : `Show ${extraCategories.length} more`}
                      </span>
                      <ChevronDown
                        className={`size-4 transition-transform duration-200 ${
                          categoriesExpanded ? "rotate-180" : ""
                        }`}
                      />
                    </CollapsibleTrigger>
                  </div>
                </Collapsible>
              )}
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
            <CardTitle className="truncate">{selectedCat.name}</CardTitle>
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
                onClick={() => onSelectedCatIdChange(null)}
              >
                <X className="size-4" />
              </Button>
            </div>
          </CardHeader>

          <div className="flex flex-col gap-0.5">
            {visibleCatEntries.map((tx) => (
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

          <TransactionPagination
            currentPage={safeCatPage}
            totalItems={selectedCat.entries.length}
            pageSize={TRANSACTIONS_PAGE_SIZE}
            onPageChange={setCatPage}
          />
        </Card>
      )}

      {/* Daily Spending Card (Apple-style D / W / M / Y) */}
      {!selectedCat && summary.categories.length > 0 && (
        <SpendingChartCard
          transactions={transactions}
          todayIso={todayIso}
          monthKey={summary.monthKey}
          hideAmounts={hideAmounts}
          range={spendingRange}
          onRangeChange={onSpendingRangeChange}
          selectedId={selectedBucketId}
          onSelectedIdChange={onSelectedBucketIdChange}
          onSelectTransaction={onSelectTransaction}
        />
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
                              if (selectedCatId === cat.id) onSelectedCatIdChange(null);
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
