import { useMemo, useState } from "react";
import {
  ArrowLeft,
  Check,
  ChevronRight,
  Loader2,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardHeaderLink, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { showToast } from "@/components/ui/toast";
import { BudgetCategoryRow } from "@/components/finance/BudgetCategoryRow";
import { CurrencyInput } from "@/components/finance/CurrencyInput";
import { CategoryAvatar } from "@/components/finance/Icons";
import { MetricAmount } from "@/components/finance/MetricAmount";
import { PageHeader } from "@/components/finance/PageHeader";
import {
  TransactionPagination,
  TRANSACTIONS_PAGE_SIZE,
} from "@/components/finance/TransactionPagination";
import { TransactionRow } from "@/components/finance/TransactionRow";
import { formatWholePeso } from "@/lib/gas";
import type {
  BudgetRule,
  CategoryStylesMap,
  Transaction,
} from "@/types/finance";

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

export interface MonthOption {
  key: string;
  shortLabel: string;
  longLabel: string;
  yearLabel: string;
}

export interface CategoryBudgetItem {
  id: string;
  name: string;
  limit: number;
  paid: number;
  pending: number;
  totalUsed: number;
  entries: Transaction[];
}

export interface BudgetSummary {
  monthKey: string;
  monthLabel: string;
  yearLabel: string;
  availableMonths: MonthOption[];
  monthlyLimit: number;
  paidTotal: number;
  pendingTotal: number;
  grandTotal: number;
  allocatedTotal: number;
  categories: CategoryBudgetItem[];
}

function formatMonthOption(key: string): MonthOption {
  const [yStr, mStr] = key.split("-");
  const y = Number(yStr);
  const m = Number(mStr) - 1;
  return {
    key,
    shortLabel: MONTH_SHORT[m] || key,
    longLabel: MONTH_LONG[m] || key,
    yearLabel: `${MONTH_LONG[m] || key} ${Number.isFinite(y) ? y : ""}`.trim(),
  };
}

export function resolveMonthBudgetLimits(
  budgets: BudgetRule[] | undefined,
  monthKey: string,
): { totalLimit: number; categoryLimits: Record<string, number> } {
  const rules = budgets ?? [];
  const defaultMap = new Map<string, number>();
  const overrideMap = new Map<string, number>();

  for (const rule of rules) {
    const key = rule.category.trim().toLowerCase();
    if (!key || rule.limit <= 0) continue;
    if (!rule.month) {
      defaultMap.set(key, rule.limit);
    } else if (rule.month === monthKey) {
      overrideMap.set(key, rule.limit);
    }
  }

  let totalLimit = 0;
  const categoryLimits: Record<string, number> = {};

  const mergedKeys = new Set([...defaultMap.keys(), ...overrideMap.keys()]);
  for (const key of mergedKeys) {
    const val = overrideMap.get(key) ?? defaultMap.get(key) ?? 0;
    if (key === "__total__") {
      totalLimit = val;
    } else if (val > 0) {
      categoryLimits[key] = val;
    }
  }

  return { totalLimit, categoryLimits };
}

export function computeBudgetSummary(
  transactions: Transaction[],
  budgets: BudgetRule[] | undefined,
  todayIso: string,
  selectedMonthKey?: string,
  fallbackMonthLabel?: string,
): BudgetSummary {
  const monthKeysSet = new Set<string>();
  const fallbackKey = todayIso ? todayIso.slice(0, 7) : "";
  if (fallbackKey) monthKeysSet.add(fallbackKey);

  for (const tx of transactions) {
    if (tx.type !== "Expense") continue;
    const mk = tx.dateIso?.slice(0, 7);
    if (mk && /^\d{4}-\d{2}$/.test(mk)) {
      monthKeysSet.add(mk);
    }
  }

  const sortedKeys = Array.from(monthKeysSet).sort((a, b) => b.localeCompare(a));
  const availableMonths = sortedKeys.map(formatMonthOption);
  const activeMonthKey =
    selectedMonthKey && monthKeysSet.has(selectedMonthKey)
      ? selectedMonthKey
      : sortedKeys[0] || "";

  const { totalLimit, categoryLimits } = resolveMonthBudgetLimits(
    budgets,
    activeMonthKey,
  );

  const buckets = new Map<
    string,
    { name: string; limit: number; paid: number; pending: number; entries: Transaction[] }
  >();

  // Seed buckets from configured budget rules (preserving original casing)
  const ruleDisplayNames = new Map<string, string>();
  for (const rule of budgets ?? []) {
    const trimmed = rule.category.trim();
    if (!trimmed || trimmed === "__TOTAL__") continue;
    if (!rule.month || rule.month === activeMonthKey) {
      ruleDisplayNames.set(trimmed.toLowerCase(), trimmed);
    }
  }

  for (const [key, limit] of Object.entries(categoryLimits)) {
    buckets.set(key, {
      name: ruleDisplayNames.get(key) ?? key,
      limit,
      paid: 0,
      pending: 0,
      entries: [],
    });
  }

  let paidTotal = 0;
  let pendingTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== "Expense") continue;
    if (activeMonthKey && tx.dateIso?.slice(0, 7) !== activeMonthKey) continue;
    const amount = Number(tx.amount) || 0;
    if (amount <= 0) continue;

    const name = tx.category?.trim() || "Uncategorized";
    const key = name.toLowerCase();
    const existing = buckets.get(key) ?? {
      name,
      limit: categoryLimits[key] ?? 0,
      paid: 0,
      pending: 0,
      entries: [],
    };
    existing.name = name;
    existing.entries.push(tx);
    if (tx.status === "Pending") {
      existing.pending += amount;
      pendingTotal += amount;
    } else {
      existing.paid += amount;
      paidTotal += amount;
    }
    buckets.set(key, existing);
  }

  const categories: CategoryBudgetItem[] = Array.from(buckets.entries())
    .map(([id, b]) => ({
      id,
      name: b.name,
      limit: b.limit,
      paid: b.paid,
      pending: b.pending,
      totalUsed: b.paid + b.pending,
      entries: b.entries,
    }))
    .sort((a, b) => {
      const aHasCap = a.limit > 0 ? 1 : 0;
      const bHasCap = b.limit > 0 ? 1 : 0;
      if (bHasCap !== aHasCap) return bHasCap - aHasCap;
      return b.totalUsed - a.totalUsed;
    });

  const allocatedTotal = Object.values(categoryLimits).reduce(
    (sum, v) => sum + (Number(v) || 0),
    0,
  );
  const activeMeta = activeMonthKey ? formatMonthOption(activeMonthKey) : null;

  return {
    monthKey: activeMonthKey,
    monthLabel: activeMeta?.longLabel || fallbackMonthLabel || "This Month",
    yearLabel: activeMeta?.yearLabel || fallbackMonthLabel || "Monthly Budget",
    availableMonths,
    monthlyLimit: totalLimit,
    paidTotal,
    pendingTotal,
    grandTotal: paidTotal + pendingTotal,
    allocatedTotal,
    categories,
  };
}

function BudgetProgressBlock({
  monthlyLimit,
  paidTotal,
  pendingTotal,
  grandTotal,
  hideAmounts,
  onEditBudgets,
}: {
  monthlyLimit: number;
  paidTotal: number;
  pendingTotal: number;
  grandTotal: number;
  hideAmounts: boolean;
  onEditBudgets?: () => void;
}) {
  const [selectedSegId, setSelectedSegId] = useState<string | null>(null);

  if (monthlyLimit <= 0) {
    return (
      <div className="flex flex-col gap-3">
        <p className="text-sm text-muted-foreground">
          Set a monthly spending limit and per-category caps to track paid and planned buys.
        </p>
        {onEditBudgets && (
          <Button type="button" variant="outline" className="w-full" onClick={onEditBudgets}>
            Set monthly budget
          </Button>
        )}
      </div>
    );
  }

  const remaining = Math.max(0, monthlyLimit - grandTotal);
  const overBy = Math.max(0, grandTotal - monthlyLimit);
  const activeColor = overBy > 0 ? "var(--destructive)" : "var(--success)";
  const denom = Math.max(monthlyLimit, grandTotal, 1);

  const segments = [
    {
      id: "paid",
      label: "Paid",
      amount: paidTotal,
      color: activeColor,
      opacity: 1,
    },
    {
      id: "pending",
      label: "Pending",
      amount: pendingTotal,
      color: activeColor,
      opacity: 0.35,
    },
    ...(remaining > 0
      ? [
          {
            id: "left",
            label: "Left",
            amount: remaining,
            color: "var(--metric-12)",
            opacity: 1,
          },
        ]
      : []),
  ].filter((s) => s.amount > 0);

  const selected = selectedSegId
    ? segments.find((s) => s.id === selectedSegId) ?? null
    : null;

  const pct = Math.round((grandTotal / monthlyLimit) * 100);
  const primaryAmount = hideAmounts
    ? "•••••"
    : formatWholePeso(selected ? selected.amount : grandTotal);

  const companion = selected
    ? `${selected.label} · ${Math.round((selected.amount / denom) * 100)}% of ${
        hideAmounts ? "•••••" : formatWholePeso(monthlyLimit)
      }`
    : overBy > 0
      ? `of ${hideAmounts ? "•••••" : formatWholePeso(monthlyLimit)} · Over ${
          hideAmounts ? "•••••" : formatWholePeso(overBy)
        }`
      : `of ${hideAmounts ? "•••••" : formatWholePeso(monthlyLimit)} · ${
          hideAmounts ? "•••••" : formatWholePeso(remaining)
        } left (${pct}%)`;

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
        <MetricAmount className="leading-none">{primaryAmount}</MetricAmount>
        <span
          className={`tabular-nums text-xs font-medium ${
            !selected && overBy > 0 ? "text-destructive" : "text-muted-foreground"
          }`}
        >
          {companion}
        </span>
      </div>

      {segments.length > 0 && (
        <div className="flex w-full items-center gap-1">
          {segments.map((seg) => {
            const isDimmed = selected !== null && selected.id !== seg.id;
            return (
              <button
                key={seg.id}
                type="button"
                onClick={() =>
                  setSelectedSegId((curr) => (curr === seg.id ? null : seg.id))
                }
                className="h-3.5 min-w-[10px] cursor-pointer rounded-sm transition-opacity outline-none focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring"
                style={{
                  flex: `${seg.amount} 1 0%`,
                  backgroundColor: seg.color,
                  opacity: isDimmed ? 0.24 : seg.opacity,
                }}
                title={
                  hideAmounts
                    ? `${seg.label}: •••••`
                    : `${seg.label}: ${formatWholePeso(seg.amount)}`
                }
                aria-label={`${seg.label}: ${
                  hideAmounts ? "hidden" : formatWholePeso(seg.amount)
                }`}
              />
            );
          })}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
        {segments.map((seg) => {
          const isSelected = selected?.id === seg.id;
          const isDimmed = selected !== null && !isSelected;
          return (
            <button
              key={`legend-${seg.id}`}
              type="button"
              onClick={() =>
                setSelectedSegId((curr) => (curr === seg.id ? null : seg.id))
              }
              className={`inline-flex cursor-pointer items-center gap-2 rounded-sm text-xs transition-opacity outline-none focus-visible:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                isSelected
                  ? "font-semibold text-foreground"
                  : "font-medium text-muted-foreground"
              }`}
              style={{ opacity: isDimmed ? 0.45 : 1 }}
            >
              <span
                className="size-2 shrink-0 rounded-full"
                style={{ backgroundColor: seg.color, opacity: seg.opacity }}
              />
              <span className="tabular-nums">
                {seg.label} {hideAmounts ? "•••••" : formatWholePeso(seg.amount)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function HomeBudgetCard({
  summary,
  hideAmounts,
  onOpenBudgets,
  onEditBudgets,
}: {
  summary: BudgetSummary;
  hideAmounts: boolean;
  onOpenBudgets: () => void;
  onEditBudgets: () => void;
}) {
  return (
    <Card className="gap-3">
      <CardHeader>
        <CardTitle>Monthly Budget</CardTitle>
        <CardHeaderLink aria-label="View budgets" onClick={onOpenBudgets}>
          {summary.monthLabel}
        </CardHeaderLink>
      </CardHeader>

      <BudgetProgressBlock
        monthlyLimit={summary.monthlyLimit}
        paidTotal={summary.paidTotal}
        pendingTotal={summary.pendingTotal}
        grandTotal={summary.grandTotal}
        hideAmounts={hideAmounts}
        onEditBudgets={onEditBudgets}
      />
    </Card>
  );
}

export function BudgetLimitsView({
  monthKey,
  monthLabel,
  categories,
  categoryStyles,
  budgets,
  onBack,
  onSave,
}: {
  monthKey: string;
  monthLabel: string;
  categories: string[];
  categoryStyles?: CategoryStylesMap;
  budgets?: BudgetRule[];
  onBack: () => void;
  onSave: (payload: {
    month: string;
    totalLimit: number;
    categoryLimits: Record<string, number>;
  }) => Promise<void>;
}) {
  const [scope, setScope] = useState<"default" | "month">("default");
  const [target, setTarget] = useState<string | null>(null); // null = list, "__TOTAL__" | categoryName = edit
  const [draft, setDraft] = useState("");
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [saving, setSaving] = useState(false);

  const targetMonth = scope === "month" ? monthKey : "";
  const resolved = useMemo(
    () => resolveMonthBudgetLimits(budgets, targetMonth),
    [budgets, targetMonth],
  );

  const allocated = useMemo(
    () =>
      categories.reduce(
        (sum, cat) =>
          sum + (resolved.categoryLimits[cat.toLowerCase()] ?? 0),
        0,
      ),
    [categories, resolved.categoryLimits],
  );

  const totalLimit = resolved.totalLimit;
  const diff = totalLimit - allocated;
  const allocPct =
    totalLimit > 0 ? Math.min(100, (allocated / totalLimit) * 100) : 0;
  const isOverAlloc = totalLimit > 0 && diff < 0;

  const openEdit = (nextTarget: string) => {
    const val =
      nextTarget === "__TOTAL__"
        ? totalLimit
        : (resolved.categoryLimits[nextTarget.toLowerCase()] ?? 0);
    setTarget(nextTarget);
    setDraft(val > 0 ? String(val) : "");
    setConfirmingClear(false);
  };

  const commitLimit = async (overrideVal?: number) => {
    if (!target) return;
    const nextVal =
      overrideVal !== undefined
        ? Math.max(0, overrideVal)
        : Math.max(0, Number(draft) || 0);

    setSaving(true);
    try {
      let nextTotal = totalLimit;
      const nextCategoryLimits: Record<string, number> = {};
      for (const cat of categories) {
        const currentVal = resolved.categoryLimits[cat.toLowerCase()] ?? 0;
        if (currentVal > 0) nextCategoryLimits[cat] = currentVal;
      }

      if (target === "__TOTAL__") {
        nextTotal = nextVal;
      } else {
        if (nextVal > 0) {
          nextCategoryLimits[target] = nextVal;
        } else {
          delete nextCategoryLimits[target];
        }
      }

      await onSave({
        month: targetMonth,
        totalLimit: nextTotal,
        categoryLimits: nextCategoryLimits,
      });
      showToast(nextVal > 0 ? "Limit saved" : "Cap cleared");
      setConfirmingClear(false);
      setTarget(null);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save limit",
        true,
      );
    } finally {
      setSaving(false);
    }
  };

  if (target !== null) {
    const isTotal = target === "__TOTAL__";
    const existingVal = isTotal
      ? totalLimit
      : (resolved.categoryLimits[target.toLowerCase()] ?? 0);
    const presets = isTotal
      ? [10000, 15000, 20000, 25000]
      : [1000, 2000, 3000, 5000];
    const title = isTotal ? "Monthly Limit" : target;
    const draftNum = Number(draft) || 0;

    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-16">
        <PageHeader
          title={title}
          left={
            <Button
              type="button"
              variant="outline"
              size="icon"
              disabled={saving}
              onClick={() => {
                setConfirmingClear(false);
                setTarget(null);
              }}
              title="Back to Budget Limits"
              aria-label="Back"
            >
              <ArrowLeft className="size-4" />
            </Button>
          }
          right={
            <>
              {existingVal > 0 && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={saving}
                  onClick={() => setConfirmingClear(true)}
                  title="Clear cap"
                  aria-label="Clear cap"
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
              <Button
                type="submit"
                form="budgetLimitForm"
                size="icon"
                disabled={saving}
                title="Save changes"
                aria-label="Save changes"
              >
                {saving ? (
                  <Loader2 className="size-4 animate-spin" />
                ) : (
                  <Check className="size-4" />
                )}
              </Button>
            </>
          }
        />

        {monthKey && (
          <ToggleGroup<"default" | "month">
            value={[scope]}
            onValueChange={(next) => {
              const picked = next[0];
              if (picked) {
                setScope(picked);
                const nextMonth = picked === "month" ? monthKey : "";
                const nextRes = resolveMonthBudgetLimits(budgets, nextMonth);
                const nextVal = isTotal
                  ? nextRes.totalLimit
                  : (nextRes.categoryLimits[target.toLowerCase()] ?? 0);
                setDraft(nextVal > 0 ? String(nextVal) : "");
              }
            }}
            aria-label="Budget scope"
            className="grid w-full grid-cols-2"
          >
            <ToggleGroupItem value="default" className="w-full">
              Every month
            </ToggleGroupItem>
            <ToggleGroupItem value="month" className="w-full">
              {monthLabel}
            </ToggleGroupItem>
          </ToggleGroup>
        )}

        <form
          id="budgetLimitForm"
          onSubmit={(e) => {
            e.preventDefault();
            void commitLimit();
          }}
        >
          <Card className="gap-3">
            <Label htmlFor="budget-limit-amount">Monthly limit</Label>
            <CurrencyInput
              id="budget-limit-amount"
              placeholder="0"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
            <div className="grid grid-cols-4 gap-2 border-t border-border pt-3">
              {presets.map((p) => {
                const isActive = draftNum === p;
                return (
                  <Button
                    key={p}
                    type="button"
                    variant="outline"
                    onClick={() => setDraft(String(p))}
                    className={`tabular-nums px-2 ${
                      isActive
                        ? "border-foreground bg-foreground text-card hover:bg-foreground hover:text-card"
                        : ""
                    }`}
                  >
                    {formatWholePeso(p)}
                  </Button>
                );
              })}
            </div>
          </Card>
        </form>

        <Dialog open={confirmingClear} onOpenChange={setConfirmingClear}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Clear cap?</DialogTitle>
              <DialogDescription>
                This removes the monthly cap for{" "}
                <span className="font-medium text-foreground">{title}</span>.
              </DialogDescription>
            </DialogHeader>
            <div className="grid grid-cols-2 gap-2">
              <Button
                type="button"
                variant="outline"
                className="w-full"
                disabled={saving}
                onClick={() => setConfirmingClear(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="destructive"
                className="w-full"
                disabled={saving}
                onClick={() => void commitLimit(0)}
              >
                Clear
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      </div>
    );
  }

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-16">
      <PageHeader
        title="Budget Limits"
        left={
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onBack}
            title="Back"
            aria-label="Back"
          >
            <ArrowLeft className="size-4" />
          </Button>
        }
      />

      {monthKey && (
        <ToggleGroup<"default" | "month">
          value={[scope]}
          onValueChange={(next) => {
            const picked = next[0];
            if (picked) setScope(picked);
          }}
          aria-label="Budget scope"
          className="grid w-full grid-cols-2"
        >
          <ToggleGroupItem value="default" className="w-full">
            Every month
          </ToggleGroupItem>
          <ToggleGroupItem value="month" className="w-full">
            {monthLabel}
          </ToggleGroupItem>
        </ToggleGroup>
      )}

      {/* Monthly Limit Card (Aligned to HomeMetricsCard 3-row layout) */}
      <Card className="gap-3">
        <CardHeader>
          <CardTitle>Monthly Limit</CardTitle>
          <CardHeaderLink
            aria-label="Edit monthly limit"
            onClick={() => openEdit("__TOTAL__")}
          >
            Edit
          </CardHeaderLink>
        </CardHeader>

        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
            <MetricAmount className="leading-none">
              {totalLimit > 0 ? formatWholePeso(totalLimit) : "Not set"}
            </MetricAmount>
            <span
              className={`tabular-nums text-xs font-medium ${
                isOverAlloc ? "text-warning" : "text-muted-foreground"
              }`}
            >
              {totalLimit > 0
                ? isOverAlloc
                  ? `Over-allocated by ${formatWholePeso(Math.abs(diff))}`
                  : `${formatWholePeso(diff)} unallocated (${Math.round(allocPct)}%)`
                : `${formatWholePeso(allocated)} allocated`}
            </span>
          </div>

          {totalLimit > 0 && (
            <>
              <div className="flex w-full items-center gap-1">
                {allocated > 0 && (
                  <div
                    className="h-3.5 min-w-[10px] rounded-sm"
                    style={{
                      flex: `${allocated} 1 0%`,
                      backgroundColor: isOverAlloc
                        ? "var(--warning)"
                        : "var(--foreground)",
                    }}
                  />
                )}
                {diff > 0 && (
                  <div
                    className="h-3.5 min-w-[10px] rounded-sm"
                    style={{
                      flex: `${diff} 1 0%`,
                      backgroundColor: "var(--metric-12)",
                    }}
                  />
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-2 text-xs font-medium text-muted-foreground">
                <span className="inline-flex items-center gap-2">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{
                      backgroundColor: isOverAlloc
                        ? "var(--warning)"
                        : "var(--foreground)",
                    }}
                  />
                  <span className="tabular-nums">
                    Allocated {formatWholePeso(allocated)}
                  </span>
                </span>
                {diff > 0 && (
                  <span className="inline-flex items-center gap-2">
                    <span
                      className="size-2 shrink-0 rounded-full"
                      style={{ backgroundColor: "var(--metric-12)" }}
                    />
                    <span className="tabular-nums">
                      Unallocated {formatWholePeso(diff)}
                    </span>
                  </span>
                )}
              </div>
            </>
          )}
        </div>
      </Card>

      {/* Categories Card (No lines, gap-1) */}
      <Card className="gap-3">
        <CardHeader>
          <CardTitle>Categories</CardTitle>
          <span className="tabular-nums text-xs font-semibold text-muted-foreground">
            {categories.length}{" "}
            {categories.length === 1 ? "category" : "categories"}
          </span>
        </CardHeader>

        <div className="flex flex-col gap-1">
          {categories.map((cat) => {
            const val = resolved.categoryLimits[cat.toLowerCase()] ?? 0;
            return (
              <button
                key={cat}
                type="button"
                onClick={() => openEdit(cat)}
                className="-mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-2 text-left transition-colors outline-none hover:bg-secondary active:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
              >
                <div className="flex min-w-0 items-center gap-3">
                  <CategoryAvatar
                    category={cat}
                    categoryStyles={categoryStyles}
                    size="sm"
                  />
                  <span className="truncate text-sm font-medium text-foreground">
                    {cat}
                  </span>
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span
                    className={`tabular-nums text-sm font-semibold ${
                      val > 0 ? "text-foreground" : "text-muted-foreground"
                    }`}
                  >
                    {val > 0 ? formatWholePeso(val) : "No cap"}
                  </span>
                  <ChevronRight className="size-4 text-muted-foreground" />
                </div>
              </button>
            );
          })}
        </div>
      </Card>
    </div>
  );
}

export function BudgetsViewContent({
  summary,
  categoryStyles,
  hideAmounts,
  selectedCatId,
  onSelectedCatIdChange,
  onSelectMonth,
  onSelectTransaction,
  onAddPlannedItem,
  onOpenEditor,
}: {
  summary: BudgetSummary;
  categoryStyles?: CategoryStylesMap;
  hideAmounts: boolean;
  selectedCatId: string | null;
  onSelectedCatIdChange: (id: string | null) => void;
  onSelectMonth: (monthKey: string) => void;
  onSelectTransaction: (tx: Transaction) => void;
  onAddPlannedItem: (category: string) => void;
  onOpenEditor: () => void;
}) {
  const [statusFilter, setStatusFilter] = useState<"All" | "Pending">("All");
  const [catPage, setCatPage] = useState(1);

  const selectedCat = useMemo(
    () =>
      selectedCatId
        ? summary.categories.find((c) => c.id === selectedCatId) ?? null
        : null,
    [selectedCatId, summary.categories],
  );

  const filteredEntries = useMemo(() => {
    if (!selectedCat) return [];
    if (statusFilter === "Pending") {
      return selectedCat.entries.filter((tx) => tx.status === "Pending");
    }
    return selectedCat.entries;
  }, [selectedCat, statusFilter]);

  const totalPages = Math.max(
    1,
    Math.ceil(filteredEntries.length / TRANSACTIONS_PAGE_SIZE),
  );
  const safePage = Math.min(catPage, totalPages);
  const pageStart = (safePage - 1) * TRANSACTIONS_PAGE_SIZE;
  const visibleEntries = useMemo(
    () =>
      filteredEntries.slice(pageStart, pageStart + TRANSACTIONS_PAGE_SIZE),
    [filteredEntries, pageStart],
  );

  const unallocated = summary.monthlyLimit - summary.allocatedTotal;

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
            aria-label="Select budget month"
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

      {/* Monthly Limit Card */}
      <Card className="gap-3">
        <CardHeader>
          <CardTitle>Monthly Limit</CardTitle>
          <CardHeaderLink aria-label="Edit budgets" onClick={onOpenEditor}>
            Edit limits
          </CardHeaderLink>
        </CardHeader>

        <BudgetProgressBlock
          monthlyLimit={summary.monthlyLimit}
          paidTotal={summary.paidTotal}
          pendingTotal={summary.pendingTotal}
          grandTotal={summary.grandTotal}
          hideAmounts={hideAmounts}
          onEditBudgets={onOpenEditor}
        />

        {summary.monthlyLimit > 0 && unallocated !== 0 && (
          <div
            className={`tabular-nums border-t border-border pt-3 text-xs font-medium ${
              unallocated < 0 ? "text-warning" : "text-muted-foreground"
            }`}
          >
            {unallocated < 0
              ? `Category caps exceed monthly limit by ${
                  hideAmounts ? "•••••" : formatWholePeso(Math.abs(unallocated))
                }`
              : `${
                  hideAmounts ? "•••••" : formatWholePeso(unallocated)
                } unallocated across categories`}
          </div>
        )}
      </Card>

      {/* Category Budgets Card */}
      <Card className="gap-3">
        <CardHeader>
          <CardTitle>Categories</CardTitle>
          <span className="tabular-nums text-xs font-semibold text-muted-foreground">
            {summary.categories.length}{" "}
            {summary.categories.length === 1 ? "category" : "categories"}
          </span>
        </CardHeader>

        {summary.categories.length === 0 ? (
          <p className="py-4 text-center text-sm text-muted-foreground">
            No category budgets or expenses for {summary.monthLabel} yet.
          </p>
        ) : (
          <div className="flex flex-col gap-0.5">
            {summary.categories.map((cat) => (
              <BudgetCategoryRow
                key={cat.id}
                name={cat.name}
                limit={cat.limit}
                paid={cat.paid}
                pending={cat.pending}
                entryCount={cat.entries.length}
                selected={selectedCat?.id === cat.id}
                hideAmounts={hideAmounts}
                categoryStyles={categoryStyles}
                onSelect={() => {
                  onSelectedCatIdChange(
                    selectedCat?.id === cat.id ? null : cat.id,
                  );
                  setStatusFilter("All");
                  setCatPage(1);
                }}
              />
            ))}
          </div>
        )}
      </Card>

      {/* Selected Category Items (Reuses TransactionRow & TransactionPagination) */}
      {selectedCat && (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle className="truncate">{selectedCat.name}</CardTitle>
            <div className="flex shrink-0 items-center gap-2">
              <span className="tabular-nums text-xs font-semibold text-muted-foreground">
                {selectedCat.entries.length}{" "}
                {selectedCat.entries.length === 1 ? "entry" : "entries"} ·{" "}
                {hideAmounts ? "•••••" : formatWholePeso(selectedCat.totalUsed)}
              </span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="-my-2 -mr-2"
                aria-label="Clear filter"
                onClick={() => onSelectedCatIdChange(null)}
              >
                <X className="size-4" />
              </Button>
            </div>
          </CardHeader>

          <ToggleGroup<"All" | "Pending">
            value={[statusFilter]}
            onValueChange={(next) => {
              const picked = next[0];
              if (picked) {
                setStatusFilter(picked);
                setCatPage(1);
              }
            }}
            aria-label="Filter category items"
            className="w-fit"
          >
            <ToggleGroupItem value="All">All</ToggleGroupItem>
            <ToggleGroupItem value="Pending">Pending</ToggleGroupItem>
          </ToggleGroup>

          {visibleEntries.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              {statusFilter === "Pending"
                ? `No pending items in ${selectedCat.name}.`
                : `No items recorded in ${selectedCat.name} yet.`}
            </p>
          ) : (
            <div className="flex flex-col gap-0.5">
              {visibleEntries.map((tx) => (
                <TransactionRow
                  key={`budget-tx-${tx.row}`}
                  tx={tx}
                  categoryStyles={categoryStyles}
                  onSelect={onSelectTransaction}
                  hideAmounts={hideAmounts}
                  showStatus={true}
                  showCategory={false}
                />
              ))}
            </div>
          )}

          <TransactionPagination
            currentPage={safePage}
            totalItems={filteredEntries.length}
            pageSize={TRANSACTIONS_PAGE_SIZE}
            onPageChange={setCatPage}
          />

          <Button
            type="button"
            variant="outline"
            className="w-full"
            onClick={() => onAddPlannedItem(selectedCat.name)}
          >
            <Plus className="size-4" />
            Add planned item
          </Button>
        </Card>
      )}
    </div>
  );
}
