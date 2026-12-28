import { useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  Check,
  ChevronRight,
  CircleDashed,
  Loader2,
  Plus,
  Settings,
  Trash2,
  X,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardHeaderLink, CardTitle } from "@/components/ui/card";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Label } from "@/components/ui/label";
import { Separator } from "@/components/ui/separator";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { dismissToast, showLoadingToast, showToast } from "@/components/ui/toast";
import { BudgetCategoryRow } from "@/components/finance/BudgetCategoryRow";
import {
  CapStatusBadge,
  getCapAlertState,
} from "@/components/finance/CapStatusBadge";
import { ColorDotPicker } from "@/components/finance/ColorDotPicker";
import { ConfirmDialog } from "@/components/finance/ConfirmDialog";
import { CurrencyInput } from "@/components/finance/CurrencyInput";
import {
  CategoryAvatar,
  resolveBucketColors,
  resolveCategoryBucket,
} from "@/components/finance/Icons";
import { MetricAmount } from "@/components/finance/MetricAmount";
import { MonthSwitcher, type MonthOption } from "@/components/finance/MonthSwitcher";
import { PageHeader } from "@/components/finance/PageHeader";
import {
  SegmentedBar,
  SegmentedBarLegend,
} from "@/components/finance/SegmentedBar";
import {
  TransactionFilterStrip,
  type TransactionStatusFilter,
} from "@/components/finance/TransactionFilterStrip";
import {
  TransactionPagination,
  TRANSACTIONS_PAGE_SIZE,
} from "@/components/finance/TransactionPagination";
import { TransactionRow } from "@/components/finance/TransactionRow";
import { formatWholePeso } from "@/lib/gas";
import type {
  BudgetBucket,
  BudgetRule,
  CategoryStylesMap,
  RecurringRule,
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

export type { MonthOption };

export interface CategoryBudgetItem {
  id: string;
  name: string;
  bucket: BudgetBucket;
  limit: number;
  paid: number;
  pending: number;
  totalUsed: number;
  hasRepeating: boolean;
  entries: Transaction[];
}

export interface BudgetSummary {
  monthKey: string;
  monthLabel: string;
  yearLabel: string;
  availableMonths: MonthOption[];
  monthlyLimit: number;
  needsLimit: number;
  wantsLimit: number;
  paidTotal: number;
  pendingTotal: number;
  grandTotal: number;
  needsPaid: number;
  needsPending: number;
  needsTotal: number;
  needsAllocated: number;
  wantsPaid: number;
  wantsPending: number;
  wantsTotal: number;
  wantsAllocated: number;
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
): {
  totalLimit: number;
  needsLimit: number;
  wantsLimit: number;
  categoryLimits: Record<string, number>;
} {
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
  let needsLimit = 0;
  let wantsLimit = 0;
  const categoryLimits: Record<string, number> = {};

  const mergedKeys = new Set([...defaultMap.keys(), ...overrideMap.keys()]);
  for (const key of mergedKeys) {
    const val = overrideMap.get(key) ?? defaultMap.get(key) ?? 0;
    if (key === "__total__") {
      totalLimit = val;
    } else if (key === "__needs__") {
      needsLimit = val;
    } else if (key === "__wants__") {
      wantsLimit = val;
    } else if (val > 0) {
      categoryLimits[key] = val;
    }
  }

  return { totalLimit, needsLimit, wantsLimit, categoryLimits };
}

export function computeBudgetSummary(
  transactions: Transaction[],
  budgets: BudgetRule[] | undefined,
  todayIso: string,
  selectedMonthKey?: string,
  fallbackMonthLabel?: string,
  categoryStyles?: CategoryStylesMap,
  recurringRules?: RecurringRule[],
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

  const { totalLimit, needsLimit, wantsLimit, categoryLimits } =
    resolveMonthBudgetLimits(budgets, activeMonthKey);

  const buckets = new Map<
    string,
    {
      name: string;
      limit: number;
      paid: number;
      pending: number;
      hasRepeating: boolean;
      entries: Transaction[];
    }
  >();

  // Seed buckets from configured budget rules (preserving original casing)
  const ruleDisplayNames = new Map<string, string>();
  for (const rule of budgets ?? []) {
    const trimmed = rule.category.trim();
    if (
      !trimmed ||
      trimmed === "__TOTAL__" ||
      trimmed === "__NEEDS__" ||
      trimmed === "__WANTS__"
    ) {
      continue;
    }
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
      hasRepeating: false,
      entries: [],
    });
  }

  const expenseRules = (recurringRules ?? []).filter(
    (r) => r.type === "Expense" && Number(r.amount) > 0,
  );
  const ruleKeySet = new Set(
    expenseRules.map(
      (r) =>
        `${(r.category || "Uncategorized").trim().toLowerCase()}::${r.description.trim().toLowerCase()}`,
    ),
  );

  let paidTotal = 0;
  let pendingTotal = 0;

  for (const tx of transactions) {
    if (tx.type !== "Expense") continue;
    if (activeMonthKey && tx.dateIso?.slice(0, 7) !== activeMonthKey) continue;
    const amount = Number(tx.amount) || 0;
    if (amount <= 0) continue;

    const name = tx.category?.trim() || "Uncategorized";
    const key = name.toLowerCase();
    const matchKey = `${key}::${(tx.description || "").trim().toLowerCase()}`;
    const isRecurring = Boolean(tx.isRecurring || ruleKeySet.has(matchKey));
    const entryTx: Transaction = isRecurring ? { ...tx, isRecurring: true } : tx;

    const existing = buckets.get(key) ?? {
      name,
      limit: categoryLimits[key] ?? 0,
      paid: 0,
      pending: 0,
      hasRepeating: false,
      entries: [],
    };
    existing.name = name;
    if (isRecurring) existing.hasRepeating = true;
    existing.entries.push(entryTx);
    if (tx.status === "Pending") {
      existing.pending += amount;
      pendingTotal += amount;
    } else {
      existing.paid += amount;
      paidTotal += amount;
    }
    buckets.set(key, existing);
  }

  // Project future-month repeating rules that have NOT been generated yet
  if (activeMonthKey && /^\d{4}-\d{2}$/.test(activeMonthKey)) {
    const [yrStr, moStr] = activeMonthKey.split("-");
    const yr = Number(yrStr);
    const mo = Number(moStr);
    const maxDay = new Date(yr, mo, 0).getDate();
    const shortMo = MONTH_SHORT[Math.max(0, Math.min(11, mo - 1))] || moStr;

    expenseRules.forEach((rule, idx) => {
      if (rule.lastGeneratedMonth && activeMonthKey <= rule.lastGeneratedMonth) {
        return; // Already generated in sheet — skip to prevent duplication
      }
      const d = Math.min(Math.max(1, Number(rule.billingDay) || 1), maxDay);
      const iso = `${activeMonthKey}-${String(d).padStart(2, "0")}`;
      if (rule.repeatUntil && iso > rule.repeatUntil.slice(0, 10)) {
        return;
      }

      const name = rule.category?.trim() || "Uncategorized";
      const key = name.toLowerCase();
      const amount = Number(rule.amount) || 0;
      const existing = buckets.get(key) ?? {
        name,
        limit: categoryLimits[key] ?? 0,
        paid: 0,
        pending: 0,
        hasRepeating: true,
        entries: [],
      };
      existing.hasRepeating = true;
      existing.pending += amount;
      pendingTotal += amount;
      existing.entries.push({
        row: -(idx + 1),
        dateIso: iso,
        dateLabel: `${shortMo} ${d}`,
        timeIso: "",
        timeLabel: "",
        description: rule.description,
        account: rule.account,
        source: rule.account,
        category: name,
        storePlatform: rule.storePlatform || "",
        seller: "",
        type: "Expense",
        status: "Pending",
        amount,
        cashBalance: 0,
        notes: rule.notes || "",
        activityAt: null,
        isRecurring: true,
        isProjected: true,
      });
      buckets.set(key, existing);
    });
  }

  const categories: CategoryBudgetItem[] = Array.from(buckets.entries())
    .map(([id, b]) => ({
      id,
      name: b.name,
      bucket: resolveCategoryBucket(b.name, categoryStyles),
      limit: b.limit,
      paid: b.paid,
      pending: b.pending,
      totalUsed: b.paid + b.pending,
      hasRepeating: b.hasRepeating,
      entries: b.entries,
    }))
    .sort((a, b) => {
      const aHasCap = a.limit > 0 ? 1 : 0;
      const bHasCap = b.limit > 0 ? 1 : 0;
      if (bHasCap !== aHasCap) return bHasCap - aHasCap;
      return b.totalUsed - a.totalUsed;
    });

  let needsPaid = 0;
  let needsPending = 0;
  let needsAllocated = 0;
  let wantsPaid = 0;
  let wantsPending = 0;
  let wantsAllocated = 0;

  for (const cat of categories) {
    if (cat.bucket === "needs") {
      needsPaid += cat.paid;
      needsPending += cat.pending;
      needsAllocated += cat.limit;
    } else {
      wantsPaid += cat.paid;
      wantsPending += cat.pending;
      wantsAllocated += cat.limit;
    }
  }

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
    needsLimit,
    wantsLimit,
    paidTotal,
    pendingTotal,
    grandTotal: paidTotal + pendingTotal,
    needsPaid,
    needsPending,
    needsTotal: needsPaid + needsPending,
    needsAllocated,
    wantsPaid,
    wantsPending,
    wantsTotal: wantsPaid + wantsPending,
    wantsAllocated,
    allocatedTotal,
    categories,
  };
}

function BudgetProgressBlock({
  summary,
  categoryStyles,
  hideAmounts,
  showBucketAlerts = false,
  onEditBudgets,
}: {
  summary: BudgetSummary;
  categoryStyles?: CategoryStylesMap;
  hideAmounts: boolean;
  showBucketAlerts?: boolean;
  onEditBudgets?: () => void;
}) {
  const [selectedSegId, setSelectedSegId] = useState<string | null>(null);
  const { monthlyLimit, needsLimit, wantsLimit, needsTotal, wantsTotal, grandTotal } = summary;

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

  const bucketColors = resolveBucketColors(categoryStyles);
  const remaining = Math.max(0, monthlyLimit - grandTotal);
  const overBy = Math.max(0, grandTotal - monthlyLimit);
  const needsState = getCapAlertState(needsTotal, needsLimit, bucketColors.needs);
  const wantsState = getCapAlertState(wantsTotal, wantsLimit, bucketColors.wants);
  const needsColor = overBy > 0 ? "var(--destructive)" : needsState.barColor;
  const wantsColor = overBy > 0 ? "var(--destructive)" : wantsState.barColor;
  const denom = Math.max(monthlyLimit, grandTotal, 1);

  const segments = [
    {
      id: "needs",
      label: "Needs",
      amount: needsTotal,
      color: needsColor,
      opacity: 1,
      badgeTone: needsState.badgeTone,
      overAmount: needsState.isOver ? Math.abs(needsState.left) : 0,
    },
    {
      id: "wants",
      label: "Wants",
      amount: wantsTotal,
      color: wantsColor,
      opacity: 1,
      badgeTone: wantsState.badgeTone,
      overAmount: wantsState.isOver ? Math.abs(wantsState.left) : 0,
    },
    ...(remaining > 0
      ? [
          {
            id: "left",
            label: "Left",
            amount: remaining,
            color: "var(--metric-12)",
            opacity: 1,
            badgeTone: null,
            overAmount: 0,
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

      <SegmentedBar
        segments={segments.map((seg) => ({
          id: seg.id,
          value: seg.amount,
          color: seg.color,
          opacity: seg.opacity,
          title: hideAmounts
            ? `${seg.label}: •••••`
            : `${seg.label}: ${formatWholePeso(seg.amount)}`,
          ariaLabel: `${seg.label}: ${
            hideAmounts ? "hidden" : formatWholePeso(seg.amount)
          }`,
        }))}
        selectedId={selected?.id ?? null}
        onSelect={(id) =>
          setSelectedSegId((curr) => (curr === id ? null : id))
        }
      />

      <SegmentedBarLegend
        items={segments.map((seg) => ({
          id: seg.id,
          color: seg.color,
          opacity: seg.opacity,
          label: (
            <span className="inline-flex items-center gap-2 tabular-nums">
              <span>
                {seg.label} {hideAmounts ? "•••••" : formatWholePeso(seg.amount)}
              </span>
              {showBucketAlerts && seg.badgeTone && (
                <CapStatusBadge
                  tone={seg.badgeTone}
                  overAmount={seg.overAmount}
                  hideAmounts={hideAmounts}
                />
              )}
            </span>
          ),
        }))}
        selectedId={selected?.id ?? null}
        onSelect={(id) =>
          setSelectedSegId((curr) => (curr === id ? null : id))
        }
      />
    </div>
  );
}

export function HomeBudgetCard({
  summary,
  categoryStyles,
  hideAmounts,
  onOpenBudgets,
  onEditBudgets,
}: {
  summary: BudgetSummary;
  categoryStyles?: CategoryStylesMap;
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
        summary={summary}
        categoryStyles={categoryStyles}
        hideAmounts={hideAmounts}
        showBucketAlerts={true}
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
  onSaveBucketColors,
  onUpdateCategoryBucket,
  onManageCategories,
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
    needsLimit: number;
    wantsLimit: number;
    categoryLimits: Record<string, number>;
  }) => Promise<void>;
  onSaveBucketColors?: (needsColor: string, wantsColor: string) => Promise<void>;
  onUpdateCategoryBucket?: (category: string, bucket: BudgetBucket) => Promise<void>;
  onManageCategories?: () => void;
}) {
  const [scope, setScope] = useState<"default" | "month">("default");
  const [target, setTarget] = useState<string | null>(null); // null = list, "__TOTAL__" | "__SPLIT__" | categoryName = edit
  const [draft, setDraft] = useState("");
  const [draftCatBucket, setDraftCatBucket] = useState<BudgetBucket>("needs");
  const [draftNeedsRatio, setDraftNeedsRatio] = useState(60);
  const [draftNeedsColor, setDraftNeedsColor] = useState("blue");
  const [draftWantsColor, setDraftWantsColor] = useState("purple");
  const [openLimitBuckets, setOpenLimitBuckets] = useState<
    Record<BudgetBucket, boolean>
  >({
    needs: true,
    wants: true,
  });
  const [confirmingClear, setConfirmingClear] = useState(false);
  const [saving, setSaving] = useState(false);

  const targetMonth = scope === "month" ? monthKey : "";
  const resolved = useMemo(
    () => resolveMonthBudgetLimits(budgets, targetMonth),
    [budgets, targetMonth],
  );
  const bucketColors = useMemo(
    () => resolveBucketColors(categoryStyles),
    [categoryStyles],
  );

  const { needsCategories, wantsCategories, needsAllocated, wantsAllocated } =
    useMemo(() => {
      const needs: string[] = [];
      const wants: string[] = [];
      let nAlloc = 0;
      let wAlloc = 0;
      for (const cat of categories) {
        const val = resolved.categoryLimits[cat.toLowerCase()] ?? 0;
        if (resolveCategoryBucket(cat, categoryStyles) === "needs") {
          needs.push(cat);
          nAlloc += val;
        } else {
          wants.push(cat);
          wAlloc += val;
        }
      }
      return {
        needsCategories: needs,
        wantsCategories: wants,
        needsAllocated: nAlloc,
        wantsAllocated: wAlloc,
      };
    }, [categories, resolved.categoryLimits, categoryStyles]);

  const allocated = needsAllocated + wantsAllocated;
  const totalLimit = resolved.totalLimit;
  const needsLimit = resolved.needsLimit;
  const wantsLimit = resolved.wantsLimit;
  const diff = totalLimit - allocated;
  const allocPct =
    totalLimit > 0 ? Math.min(100, (allocated / totalLimit) * 100) : 0;
  const isOverAlloc = totalLimit > 0 && diff < 0;

  const openEdit = (nextTarget: string) => {
    if (nextTarget === "__SPLIT__") {
      const currentRatio =
        totalLimit > 0 && needsLimit > 0
          ? Math.round((needsLimit / totalLimit) * 100)
          : 60;
      setDraftNeedsRatio(
        [50, 60, 70, 80].includes(currentRatio) ? currentRatio : 60,
      );
      setDraftNeedsColor(bucketColors.needs);
      setDraftWantsColor(bucketColors.wants);
      setTarget("__SPLIT__");
      setConfirmingClear(false);
      return;
    }

    const val =
      nextTarget === "__TOTAL__"
        ? totalLimit
        : (resolved.categoryLimits[nextTarget.toLowerCase()] ?? 0);
    setTarget(nextTarget);
    setDraft(val > 0 ? String(val) : "");
    if (nextTarget !== "__TOTAL__") {
      setDraftCatBucket(resolveCategoryBucket(nextTarget, categoryStyles));
    }
    setConfirmingClear(false);
  };

  const commitLimit = async (overrideVal?: number) => {
    if (!target) return;
    const nextVal =
      overrideVal !== undefined
        ? Math.max(0, overrideVal)
        : Math.max(0, Number(draft) || 0);

    const loadingMessage =
      target === "__SPLIT__"
        ? overrideVal === 0
          ? "Clearing split..."
          : "Saving Needs & Wants..."
        : nextVal > 0
          ? "Saving limit..."
          : "Clearing cap...";
    const loadingToastId = showLoadingToast(loadingMessage);
    setSaving(true);
    try {
      let nextTotal = totalLimit;
      let nextNeeds = needsLimit;
      let nextWants = wantsLimit;
      const nextCategoryLimits: Record<string, number> = {};
      for (const cat of categories) {
        const currentVal = resolved.categoryLimits[cat.toLowerCase()] ?? 0;
        if (currentVal > 0) nextCategoryLimits[cat] = currentVal;
      }

      if (target === "__TOTAL__") {
        nextTotal = nextVal;
        if (nextTotal > 0 && (needsLimit > 0 || wantsLimit > 0) && totalLimit > 0) {
          const ratio = needsLimit / totalLimit;
          nextNeeds = Math.round(nextTotal * ratio);
          nextWants = Math.max(0, nextTotal - nextNeeds);
        } else if (nextTotal === 0) {
          nextNeeds = 0;
          nextWants = 0;
        }
      } else if (target === "__SPLIT__") {
        if (overrideVal === 0) {
          nextNeeds = 0;
          nextWants = 0;
        } else {
          nextNeeds = Math.round(totalLimit * (draftNeedsRatio / 100));
          nextWants = Math.max(0, totalLimit - nextNeeds);
        }
        if (
          onSaveBucketColors &&
          (draftNeedsColor !== bucketColors.needs ||
            draftWantsColor !== bucketColors.wants)
        ) {
          await onSaveBucketColors(draftNeedsColor, draftWantsColor);
        }
      } else {
        if (nextVal > 0) {
          nextCategoryLimits[target] = nextVal;
        } else {
          delete nextCategoryLimits[target];
        }
        const prevBucket = resolveCategoryBucket(target, categoryStyles);
        if (onUpdateCategoryBucket && draftCatBucket !== prevBucket) {
          await onUpdateCategoryBucket(target, draftCatBucket);
        }
      }

      await onSave({
        month: targetMonth,
        totalLimit: nextTotal,
        needsLimit: nextNeeds,
        wantsLimit: nextWants,
        categoryLimits: nextCategoryLimits,
      });
      dismissToast(loadingToastId);
      showToast(
        target === "__SPLIT__"
          ? overrideVal === 0
            ? "Split cleared"
            : "Needs & Wants saved"
          : nextVal > 0
            ? "Limit saved"
            : "Cap cleared",
      );
      setConfirmingClear(false);
      setTarget(null);
    } catch (err) {
      dismissToast(loadingToastId);
      showToast(
        err instanceof Error ? err.message : "Failed to save limit",
        true,
      );
    } finally {
      dismissToast(loadingToastId);
      setSaving(false);
    }
  };

  if (target === "__SPLIT__") {
    const previewNeeds =
      totalLimit > 0 ? Math.round(totalLimit * (draftNeedsRatio / 100)) : 0;
    const previewWants =
      totalLimit > 0 ? Math.max(0, totalLimit - previewNeeds) : 0;
    const hasExistingSplit = needsLimit > 0 || wantsLimit > 0;

    return (
      <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-16">
        <PageHeader
          title="Needs & Wants"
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
              {hasExistingSplit && (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  disabled={saving}
                  onClick={() => setConfirmingClear(true)}
                  title="Clear split"
                  aria-label="Clear split"
                  className="text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
              <Button
                type="button"
                variant="default"
                size="icon"
                disabled={saving || totalLimit <= 0}
                onClick={() => void commitLimit(1)}
                title="Save"
                aria-label="Save"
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

        <Card className="gap-4">
          <div className="flex items-center justify-between gap-2">
            <Label>
              {totalLimit > 0
                ? `Split of ${formatWholePeso(totalLimit)}`
                : "Set a Monthly Limit first"}
            </Label>
            <span className="tabular-nums text-xs font-medium text-muted-foreground">
              {draftNeedsRatio}% · {100 - draftNeedsRatio}%
            </span>
          </div>

          <div className="grid grid-cols-4 gap-2">
            {[50, 60, 70, 80].map((r) => {
              const isActive = draftNeedsRatio === r;
              return (
                <Button
                  key={r}
                  type="button"
                  variant="outline"
                  disabled={saving}
                  onClick={() => setDraftNeedsRatio(r)}
                  className={`tabular-nums px-2 ${
                    isActive
                      ? "border-foreground bg-foreground text-card hover:bg-foreground hover:text-card"
                      : ""
                  }`}
                >
                  {r} · {100 - r}
                </Button>
              );
            })}
          </div>

          {totalLimit > 0 && (
            <>
              <SegmentedBar
                segments={[
                  {
                    id: "needs",
                    value: previewNeeds,
                    color: `var(--cat-${draftNeedsColor}-solid)`,
                  },
                  {
                    id: "wants",
                    value: previewWants,
                    color: `var(--cat-${draftWantsColor}-solid)`,
                  },
                ]}
              />

              <SegmentedBarLegend
                items={[
                  {
                    id: "needs",
                    color: `var(--cat-${draftNeedsColor}-solid)`,
                    label: (
                      <span className="tabular-nums">
                        Needs {formatWholePeso(previewNeeds)}
                      </span>
                    ),
                  },
                  {
                    id: "wants",
                    color: `var(--cat-${draftWantsColor}-solid)`,
                    label: (
                      <span className="tabular-nums">
                        Wants {formatWholePeso(previewWants)}
                      </span>
                    ),
                  },
                ]}
              />
            </>
          )}

          <Separator />

          <ColorDotPicker
            label="Needs color"
            value={draftNeedsColor}
            disabled={saving}
            disabledKeys={[draftWantsColor]}
            onChange={setDraftNeedsColor}
          />

          <ColorDotPicker
            label="Wants color"
            value={draftWantsColor}
            disabled={saving}
            disabledKeys={[draftNeedsColor]}
            onChange={setDraftWantsColor}
          />
        </Card>

        <ConfirmDialog
          open={confirmingClear}
          onOpenChange={setConfirmingClear}
          title="Clear split?"
          description="This removes the Needs and Wants caps while keeping your Monthly Limit."
          confirmLabel="Clear"
          disabled={saving}
          onConfirm={() => void commitLimit(0)}
        />
      </div>
    );
  }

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

        <form
          id="budgetLimitForm"
          onSubmit={(e) => {
            e.preventDefault();
            void commitLimit();
          }}
          className="flex flex-col gap-3"
        >
          {!isTotal && (
            <Card className="gap-3">
              <CardHeader>
                <CardTitle>Category Group</CardTitle>
                <span className="text-xs font-medium text-muted-foreground">
                  All months
                </span>
              </CardHeader>
              <ToggleGroup<BudgetBucket>
                value={[draftCatBucket]}
                onValueChange={(next) => {
                  const picked = next[0];
                  if (picked) setDraftCatBucket(picked);
                }}
                aria-label="Category group"
                className="grid w-full grid-cols-2"
              >
                <ToggleGroupItem value="needs" className="w-full gap-2">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: `var(--cat-${bucketColors.needs}-solid)` }}
                  />
                  Needs
                </ToggleGroupItem>
                <ToggleGroupItem value="wants" className="w-full gap-2">
                  <span
                    className="size-2 shrink-0 rounded-full"
                    style={{ backgroundColor: `var(--cat-${bucketColors.wants}-solid)` }}
                  />
                  Wants
                </ToggleGroupItem>
              </ToggleGroup>
            </Card>
          )}

          <Card className="gap-3">
            <CardHeader>
              <CardTitle>Monthly Cap</CardTitle>
              {monthKey && (
                <Badge variant="default">
                  {scope === "month" ? `${monthLabel} only` : "Every month"}
                </Badge>
              )}
            </CardHeader>
            <CurrencyInput
              id="budget-limit-amount"
              aria-label="Monthly limit"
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
            {monthKey && (
              <div className="flex items-center justify-between gap-3 border-t border-border pt-3">
                <div className="min-w-0">
                  <Label
                    htmlFor="budget-scope-switch"
                    className="text-sm font-medium text-foreground"
                  >
                    Only for {monthLabel}
                  </Label>
                  <p className="text-xs text-muted-foreground">
                    Override your usual monthly cap just for this month
                  </p>
                </div>
                <Switch
                  id="budget-scope-switch"
                  checked={scope === "month"}
                  onCheckedChange={(checked) => {
                    const picked = checked ? "month" : "default";
                    setScope(picked);
                    const nextMonth = checked ? monthKey : "";
                    const nextRes = resolveMonthBudgetLimits(budgets, nextMonth);
                    const nextVal = isTotal
                      ? nextRes.totalLimit
                      : (nextRes.categoryLimits[target.toLowerCase()] ?? 0);
                    setDraft(nextVal > 0 ? String(nextVal) : "");
                  }}
                />
              </div>
            )}
          </Card>
        </form>

        <ConfirmDialog
          open={confirmingClear}
          onOpenChange={setConfirmingClear}
          title="Clear cap?"
          description={
            <>
              This removes the monthly cap for{" "}
              <span className="font-medium text-foreground">{title}</span>.
            </>
          }
          confirmLabel="Clear"
          disabled={saving}
          onConfirm={() => void commitLimit(0)}
        />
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
        right={
          onManageCategories && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={onManageCategories}
              title="Manage Categories"
              aria-label="Manage Categories"
            >
              <Settings className="size-4" />
            </Button>
          )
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
              <SegmentedBar
                segments={[
                  {
                    id: "allocated",
                    value: allocated,
                    color: isOverAlloc ? "var(--warning)" : "var(--foreground)",
                  },
                  {
                    id: "unallocated",
                    value: Math.max(0, diff),
                    color: "var(--metric-12)",
                  },
                ]}
              />

              <SegmentedBarLegend
                items={[
                  {
                    id: "allocated",
                    color: isOverAlloc ? "var(--warning)" : "var(--foreground)",
                    label: (
                      <span className="tabular-nums">
                        Allocated {formatWholePeso(allocated)}
                      </span>
                    ),
                  },
                  ...(diff > 0
                    ? [
                        {
                          id: "unallocated",
                          color: "var(--metric-12)",
                          label: (
                            <span className="tabular-nums">
                              Unallocated {formatWholePeso(diff)}
                            </span>
                          ),
                        },
                      ]
                    : []),
                ]}
              />
            </>
          )}
        </div>
      </Card>

      {/* Needs & Wants Split Card */}
      <Card className="gap-3">
        <CardHeader>
          <CardTitle>Needs & Wants Split</CardTitle>
          <CardHeaderLink
            aria-label="Edit Needs and Wants split"
            onClick={() => openEdit("__SPLIT__")}
          >
            Edit
          </CardHeaderLink>
        </CardHeader>

        {needsLimit > 0 || wantsLimit > 0 ? (
          <div className="flex flex-col gap-3">
            {totalLimit > 0 && (
              <span className="tabular-nums text-xs font-medium text-muted-foreground">
                {Math.round((needsLimit / totalLimit) * 100)}% Needs ·{" "}
                {Math.round((wantsLimit / totalLimit) * 100)}% Wants
              </span>
            )}
            <SegmentedBar
              segments={[
                {
                  id: "needs",
                  value: needsLimit,
                  color: `var(--cat-${bucketColors.needs}-solid)`,
                },
                {
                  id: "wants",
                  value: wantsLimit,
                  color: `var(--cat-${bucketColors.wants}-solid)`,
                },
              ]}
            />
            <SegmentedBarLegend
              items={[
                {
                  id: "needs",
                  color: `var(--cat-${bucketColors.needs}-solid)`,
                  label: (
                    <span className="tabular-nums">
                      Needs {formatWholePeso(needsLimit)}
                    </span>
                  ),
                },
                {
                  id: "wants",
                  color: `var(--cat-${bucketColors.wants}-solid)`,
                  label: (
                    <span className="tabular-nums">
                      Wants {formatWholePeso(wantsLimit)}
                    </span>
                  ),
                },
              ]}
            />
          </div>
        ) : (
          <p className="text-xs text-muted-foreground">
            {totalLimit > 0
              ? "Split your monthly limit into Needs and Wants caps."
              : "Set a Monthly Limit first to split into Needs and Wants."}
          </p>
        )}
      </Card>

      {/* Variation B Collapsible Bucket Cards for Needs & Wants */}
      {[
        {
          key: "needs" as const,
          label: "Needs",
          list: needsCategories,
          cap: needsLimit,
          alloc: needsAllocated,
          color: bucketColors.needs,
        },
        {
          key: "wants" as const,
          label: "Wants",
          list: wantsCategories,
          cap: wantsLimit,
          alloc: wantsAllocated,
          color: bucketColors.wants,
        },
      ]
        .filter((group) => group.list.length > 0)
        .map((group) => {
          const isOpen = openLimitBuckets[group.key];
          const bucketDiff = group.cap - group.alloc;
          const isBucketOver = group.cap > 0 && bucketDiff < 0;

          return (
            <Collapsible
              key={group.key}
              open={isOpen}
              onOpenChange={(nextOpen) =>
                setOpenLimitBuckets((curr) => ({
                  ...curr,
                  [group.key]: nextOpen,
                }))
              }
            >
              <Card className="gap-3">
                <CollapsibleTrigger
                  className={`flex-col items-stretch gap-0 ${
                    isOpen ? "-mx-4 w-[calc(100%+2rem)] rounded-none border-b border-border px-4 pb-3" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                      <ChevronRight
                        className={`size-4 text-muted-foreground transition-transform ${
                          isOpen ? "rotate-90" : ""
                        }`}
                      />
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{
                          backgroundColor: `var(--cat-${group.color}-solid)`,
                        }}
                      />
                      {group.label}
                    </span>
                    <span className="tabular-nums text-sm font-semibold text-foreground">
                      {group.cap > 0 ? (
                        <>
                          {formatWholePeso(group.alloc)}{" "}
                          <span className="font-normal text-muted-foreground">
                            of {formatWholePeso(group.cap)}
                          </span>
                        </>
                      ) : (
                        formatWholePeso(group.alloc)
                      )}
                    </span>
                  </div>

                  <div className="mt-0.5 flex items-center justify-between gap-3 text-xs tabular-nums">
                    <span className="text-muted-foreground">
                      {group.list.length}{" "}
                      {group.list.length === 1 ? "category" : "categories"}
                    </span>
                    <span
                      className={`font-medium ${
                        isBucketOver ? "text-warning" : "text-muted-foreground"
                      }`}
                    >
                      {group.cap > 0
                        ? isBucketOver
                          ? `Over-allocated by ${formatWholePeso(Math.abs(bucketDiff))}`
                          : `${formatWholePeso(bucketDiff)} unallocated`
                        : `${formatWholePeso(group.alloc)} allocated`}
                    </span>
                  </div>
                </CollapsibleTrigger>

                <CollapsiblePanel className="-mx-2 px-2">
                  <div className="flex flex-col gap-1">
                    {group.list.map((cat) => {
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
                </CollapsiblePanel>
              </Card>
            </Collapsible>
          );
        })}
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
  const [statusFilter, setStatusFilter] = useState<TransactionStatusFilter>("All");
  const [catPage, setCatPage] = useState(1);
  const [openBuckets, setOpenBuckets] = useState<Record<BudgetBucket, boolean>>({
    needs: true,
    wants: true,
  });

  const bucketColors = useMemo(
    () => resolveBucketColors(categoryStyles),
    [categoryStyles],
  );

  const selectedCat = useMemo(
    () =>
      selectedCatId
        ? summary.categories.find((c) => c.id === selectedCatId) ?? null
        : null,
    [selectedCatId, summary.categories],
  );

  const filteredEntries = useMemo(() => {
    if (!selectedCat) return [];
    if (statusFilter === "All") return selectedCat.entries;
    return selectedCat.entries.filter((tx) => tx.status === statusFilter);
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
  const bucketGroups = [
    {
      key: "needs" as const,
      label: "Needs",
      cap: summary.needsLimit,
      paid: summary.needsPaid,
      pending: summary.needsPending,
      total: summary.needsTotal,
      color: bucketColors.needs,
      items: summary.categories.filter((c) => c.bucket === "needs"),
    },
    {
      key: "wants" as const,
      label: "Wants",
      cap: summary.wantsLimit,
      paid: summary.wantsPaid,
      pending: summary.wantsPending,
      total: summary.wantsTotal,
      color: bucketColors.wants,
      items: summary.categories.filter((c) => c.bucket === "wants"),
    },
  ];

  return (
    <div className="flex flex-col gap-4">
      <MonthSwitcher
        months={summary.availableMonths}
        monthKey={summary.monthKey}
        monthLabel={summary.monthLabel}
        yearLabel={summary.yearLabel}
        ariaLabel="Select budget month"
        onSelectMonth={(picked) => {
          onSelectedCatIdChange(null);
          onSelectMonth(picked);
        }}
      />

      {/* Monthly Limit Card */}
      <Card className="gap-3">
        <CardHeader>
          <CardTitle>Monthly Limit</CardTitle>
          <CardHeaderLink aria-label="Edit budgets" onClick={onOpenEditor}>
            Edit limits
          </CardHeaderLink>
        </CardHeader>

        <BudgetProgressBlock
          summary={summary}
          categoryStyles={categoryStyles}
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

      {/* Variation B: Clean Collapsible Needs & Wants Bucket Cards */}
      {summary.categories.length === 0 ? (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle>Categories</CardTitle>
          </CardHeader>
          <p className="py-4 text-center text-sm text-muted-foreground">
            No category budgets or expenses for {summary.monthLabel} yet.
          </p>
        </Card>
      ) : (
        bucketGroups.map((group) => {
          const isOpen = openBuckets[group.key];
          const hasCap = group.cap > 0;
          const { left, isOver, barColor, badgeTone } = getCapAlertState(
            group.total,
            group.cap,
            group.color,
          );

          return (
            <Collapsible
              key={group.key}
              open={isOpen}
              onOpenChange={(nextOpen) =>
                setOpenBuckets((curr) => ({ ...curr, [group.key]: nextOpen }))
              }
            >
              <Card className="gap-3">
                <CollapsibleTrigger
                  className={`flex-col items-stretch gap-0 ${
                    isOpen ? "-mx-4 w-[calc(100%+2rem)] rounded-none border-b border-border px-4 pb-3" : ""
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="inline-flex items-center gap-2 text-sm font-semibold text-foreground">
                      <ChevronRight
                        className={`size-4 text-muted-foreground transition-transform ${
                          isOpen ? "rotate-90" : ""
                        }`}
                      />
                      <span
                        className="size-2 shrink-0 rounded-full"
                        style={{ backgroundColor: barColor }}
                      />
                      {group.label}
                    </span>
                    <span className="tabular-nums text-sm font-semibold text-foreground">
                      {hideAmounts ? (
                        "•••••"
                      ) : hasCap ? (
                        <>
                          {formatWholePeso(group.total)}{" "}
                          <span className="font-normal text-muted-foreground">
                            of {formatWholePeso(group.cap)}
                          </span>
                        </>
                      ) : (
                        formatWholePeso(group.total)
                      )}
                    </span>
                  </div>

                  <div className="mt-0.5 flex items-center justify-between gap-3 text-xs tabular-nums">
                    <span className="text-muted-foreground">
                      {group.items.length}{" "}
                      {group.items.length === 1 ? "category" : "categories"}
                    </span>
                    {hasCap && badgeTone ? (
                      <CapStatusBadge
                        tone={badgeTone}
                        overAmount={isOver ? Math.abs(left) : 0}
                        hideAmounts={hideAmounts}
                      />
                    ) : (
                      <span className="font-medium text-muted-foreground">
                        {hasCap
                          ? hideAmounts
                            ? "•••"
                            : `${formatWholePeso(left)} left`
                          : group.pending > 0
                            ? `${hideAmounts ? "•••" : formatWholePeso(group.pending)} pending`
                            : "All paid"}
                      </span>
                    )}
                  </div>
                </CollapsibleTrigger>

                <CollapsiblePanel className="-mx-2 px-2">
                  {(() => {
                    const bucketAllocated = group.items.reduce(
                      (sum, cat) => sum + cat.limit,
                      0,
                    );
                    const bucketUnallocated = group.cap - bucketAllocated;
                    const showUnallocated =
                      group.cap > 0 && bucketUnallocated !== 0;
                    const isOverAlloc = bucketUnallocated < 0;

                    if (group.items.length === 0 && !showUnallocated) {
                      return (
                        <p className="py-3 text-center text-xs text-muted-foreground">
                          No {group.label.toLowerCase()} categories yet.
                        </p>
                      );
                    }

                    return (
                      <div className="flex flex-col gap-0.5">
                        {group.items.map((cat) => (
                          <BudgetCategoryRow
                            key={cat.id}
                            name={cat.name}
                            limit={cat.limit}
                            paid={cat.paid}
                            pending={cat.pending}
                            entryCount={cat.entries.length}
                            hasRepeating={cat.hasRepeating}
                            selected={selectedCat?.id === cat.id}
                            hideAmounts={hideAmounts}
                            bucketColorKey={group.color}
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

                        {showUnallocated && (
                          <button
                            type="button"
                            data-slot="budget-unallocated-row"
                            onClick={onOpenEditor}
                            className="-mx-2 flex w-[calc(100%+1rem)] shrink-0 cursor-pointer items-center gap-3 rounded-md px-2 py-2 text-left transition-colors outline-none hover:bg-secondary active:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
                          >
                            <span
                              className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full border border-dashed ${
                                isOverAlloc
                                  ? "border-warning-border bg-warning-tint text-warning"
                                  : "border-border bg-secondary text-muted-foreground"
                              }`}
                            >
                              {isOverAlloc ? (
                                <AlertTriangle className="size-4" />
                              ) : (
                                <CircleDashed className="size-4" />
                              )}
                            </span>

                            <div className="min-w-0 flex-1">
                              <div className="flex items-baseline justify-between gap-3">
                                <span className="min-w-0 truncate text-sm font-medium text-muted-foreground">
                                  {isOverAlloc ? "Over-allocated" : "Unallocated"}
                                </span>
                                <span
                                  className={`shrink-0 tabular-nums text-right text-sm font-semibold ${
                                    isOverAlloc
                                      ? "text-warning"
                                      : "text-foreground"
                                  }`}
                                >
                                  {hideAmounts
                                    ? "•••••"
                                    : `${isOverAlloc ? "+" : ""}${formatWholePeso(
                                        Math.abs(bucketUnallocated),
                                      )}`}
                                </span>
                              </div>
                              <div className="mt-0.5 text-xs text-muted-foreground">
                                {isOverAlloc
                                  ? `Caps exceed ${group.label} limit`
                                  : "Left to assign"}
                              </div>
                            </div>
                          </button>
                        )}
                      </div>
                    );
                  })()}
                </CollapsiblePanel>
              </Card>
            </Collapsible>
          );
        })
      )}

      {/* Selected Category Items (Reuses TransactionFilterStrip, TransactionRow & TransactionPagination) */}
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

          <TransactionFilterStrip
            statusFilter={statusFilter}
            onStatusFilterChange={(next) => {
              setStatusFilter(next);
              setCatPage(1);
            }}
          />

          {visibleEntries.length === 0 ? (
            <p className="py-4 text-center text-xs text-muted-foreground">
              {statusFilter === "All"
                ? `No items recorded in ${selectedCat.name} yet.`
                : `No ${statusFilter.toLowerCase()} items in ${selectedCat.name}.`}
            </p>
          ) : (
            <div className="flex flex-col gap-0.5">
              {visibleEntries.map((tx) => (
                <TransactionRow
                  key={`budget-tx-${tx.row}`}
                  tx={tx}
                  categoryStyles={categoryStyles}
                  onSelect={(item) => {
                    if (item.isProjected) return;
                    onSelectTransaction(item);
                  }}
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
