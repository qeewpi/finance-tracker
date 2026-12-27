import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  Eye,
  EyeOff,
  Landmark,
  Moon,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Sun,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardHeaderLink, CardTitle } from "@/components/ui/card";
import { Separator } from "@/components/ui/separator";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { showToast } from "@/components/ui/toast";
import { TransactionFilterStrip } from "@/components/finance/TransactionFilterStrip";
import {
  TransactionPagination,
  TRANSACTIONS_PAGE_SIZE,
} from "@/components/finance/TransactionPagination";
import { SourceRow } from "@/components/finance/SourceRow";
import {
  BudgetsViewContent,
  HomeBudgetCard,
  computeBudgetSummary,
} from "@/components/finance/BudgetsView";
import {
  HomeMetricsCard,
  MetricsViewContent,
  computeMetricsSummary,
  type SpendingRange,
} from "@/components/finance/MetricsView";
import { MetricAmount, MetricAmountCents } from "@/components/finance/MetricAmount";
import { PageHeader } from "@/components/finance/PageHeader";
import {
  HomeDashboardSkeleton,
  MetricsViewSkeleton,
  SourcesListSkeleton,
  TransactionsListSkeleton,
} from "@/components/finance/Skeletons";
import { TransactionRow } from "@/components/finance/TransactionRow";
import { formatPesoCompact, formatPesoParts, formatWholePeso, runGas } from "@/lib/gas";
import type { HomeDashboardData, SourceItem, Transaction } from "@/types/finance";

export type HomeSubView =
  | "home"
  | "all-transactions"
  | "all-sources"
  | "metrics"
  | "budgets";

interface HomeViewProps {
  data: HomeDashboardData | null;
  loading: boolean;
  subView: HomeSubView;
  onSubViewChange: (view: HomeSubView) => void;
  searchOpen: boolean;
  onSearchOpenChange: (open: boolean | ((prev: boolean) => boolean)) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  selectedMetricMonth: string | undefined;
  onSelectedMetricMonthChange: (monthKey: string | undefined) => void;
  selectedMetricCatId: string | null;
  onSelectedMetricCatIdChange: (id: string | null) => void;
  selectedBudgetMonth: string | undefined;
  onSelectedBudgetMonthChange: (monthKey: string | undefined) => void;
  selectedBudgetCatId: string | null;
  onSelectedBudgetCatIdChange: (id: string | null) => void;
  spendingRange: SpendingRange;
  onSpendingRangeChange: (range: SpendingRange) => void;
  selectedSpendingBucketId: string | null;
  onSelectedSpendingBucketIdChange: (id: string | null) => void;
  onRefresh: () => void;
  hideAmounts: boolean;
  onToggleHideAmounts: (next: boolean) => void;
  darkMode: boolean;
  onToggleDarkMode: (next: boolean) => void;
  onToggleIncludeSavings: (next: boolean) => void;
  onMarkPaid: (row: number) => void;
  onNewEntry: () => void;
  onAddPlannedItem: (category: string) => void;
  onOpenBudgetLimits: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onEditSource: (source: SourceItem | null) => void;
}

const HOME_RECENT_LIMIT = 5;
const ALL_TRANSACTIONS_PAGE_SIZE = TRANSACTIONS_PAGE_SIZE;

const STORAGE_KEY_HIDE_FUTURE_DATES = "ft_hide_future_dates";

function readHideFutureDates(): boolean {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_HIDE_FUTURE_DATES);
    return saved === null ? true : saved === "1";
  } catch {
    return true;
  }
}

function writeHideFutureDates(next: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY_HIDE_FUTURE_DATES, next ? "1" : "0");
  } catch {
    // Ignore storage errors
  }
}

export function HomeView({
  data,
  loading,
  subView,
  onSubViewChange,
  searchOpen,
  onSearchOpenChange: setSearchOpen,
  searchQuery,
  onSearchQueryChange: setSearchQuery,
  selectedMetricMonth,
  onSelectedMetricMonthChange: setSelectedMetricMonth,
  selectedMetricCatId,
  onSelectedMetricCatIdChange,
  selectedBudgetMonth,
  onSelectedBudgetMonthChange: setSelectedBudgetMonth,
  selectedBudgetCatId,
  onSelectedBudgetCatIdChange,
  spendingRange,
  onSpendingRangeChange,
  selectedSpendingBucketId,
  onSelectedSpendingBucketIdChange,
  onRefresh,
  hideAmounts,
  onToggleHideAmounts,
  darkMode,
  onToggleDarkMode,
  onToggleIncludeSavings,
  onMarkPaid: _onMarkPaid,
  onNewEntry,
  onAddPlannedItem,
  onOpenBudgetLimits,
  onEditTransaction,
  onEditSource,
}: HomeViewProps) {
  const [statusFilter, setStatusFilter] = useState<"All" | "Pending">("All");
  const [typeFilters, setTypeFilters] = useState<string[]>([]);
  const [allStatusFilter, setAllStatusFilter] = useState<"All" | "Pending">("All");
  const [allTypeFilters, setAllTypeFilters] = useState<string[]>([]);
  const [hideFutureDates, setHideFutureDates] = useState<boolean>(readHideFutureDates);
  const [currentPage, setCurrentPage] = useState(1);
  const [menuOpen, setMenuOpen] = useState(false);

  const toggleHideAmounts = () => {
    onToggleHideAmounts(!hideAmounts);
  };

  const activeStatusFilter =
    subView === "all-transactions" ? allStatusFilter : statusFilter;
  const activeTypeFilters =
    subView === "all-transactions" ? allTypeFilters : typeFilters;
  const setActiveStatusFilter =
    subView === "all-transactions" ? setAllStatusFilter : setStatusFilter;

  const transactions = useMemo(() => data?.transactions ?? [], [data?.transactions]);
  const sources = data?.sources ?? [];
  const todayIso = data?.todayIso ?? "";
  const kpis = data?.kpis ?? {
    availableCash: 0,
    savings: 0,
    expected: 0,
    unpaid: 0,
    projectedMonthEnd: 0,
    includeSavings: false,
  };

  const setActiveTypeFilters =
    subView === "all-transactions" ? setAllTypeFilters : setTypeFilters;

  const navigateToTransactions = (
    nextStatus: "All" | "Pending",
    nextTypes: string[],
  ) => {
    setAllStatusFilter(nextStatus);
    setAllTypeFilters(nextTypes);
    setCurrentPage(1);
    onSubViewChange("all-transactions");
  };

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (activeStatusFilter === "Pending" && tx.status !== "Pending")
        return false;
      if (activeTypeFilters.length > 0 && !activeTypeFilters.includes(tx.type)) return false;
      if (hideFutureDates && todayIso && tx.dateIso > todayIso) return false;
      if (q) {
        const hay = [
          tx.description,
          tx.account,
          tx.category,
          tx.storePlatform,
          tx.status,
          tx.type,
        ]
          .join(" ")
          .toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, activeStatusFilter, activeTypeFilters, hideFutureDates, todayIso, searchQuery]);

  const showFilteredTotal = activeTypeFilters.length === 1;
  const filteredTotal = useMemo(
    () =>
      showFilteredTotal
        ? filteredTransactions.reduce((sum, tx) => sum + (Number(tx.amount) || 0), 0)
        : 0,
    [filteredTransactions, showFilteredTotal],
  );

  const totalPages = Math.max(
    1,
    Math.ceil(filteredTransactions.length / ALL_TRANSACTIONS_PAGE_SIZE),
  );
  const safePage = Math.min(currentPage, totalPages);
  const pageStart = (safePage - 1) * ALL_TRANSACTIONS_PAGE_SIZE;
  const pageEnd = Math.min(
    pageStart + ALL_TRANSACTIONS_PAGE_SIZE,
    filteredTransactions.length,
  );

  const visibleRecent = useMemo(
    () =>
      subView === "all-transactions"
        ? filteredTransactions.slice(pageStart, pageEnd)
        : filteredTransactions.slice(0, HOME_RECENT_LIMIT),
    [filteredTransactions, subView, pageStart, pageEnd],
  );

  const metricsSummary = useMemo(
    () =>
      computeMetricsSummary(
        transactions,
        todayIso,
        selectedMetricMonth,
        data?.monthLabel,
      ),
    [transactions, todayIso, selectedMetricMonth, data?.monthLabel],
  );

  const budgetSummary = useMemo(
    () =>
      computeBudgetSummary(
        transactions,
        data?.budgets,
        todayIso,
        selectedBudgetMonth,
        data?.monthLabel,
        data?.categoryStyles,
      ),
    [
      transactions,
      data?.budgets,
      todayIso,
      selectedBudgetMonth,
      data?.monthLabel,
      data?.categoryStyles,
    ],
  );

  const heroParts = formatPesoParts(kpis.availableCash);
  const projectedParts = formatPesoParts(kpis.projectedMonthEnd);

  const headerTitle =
    subView === "all-transactions"
      ? "All Transactions"
      : subView === "all-sources"
        ? "Sources"
        : subView === "metrics"
          ? "Metrics"
          : subView === "budgets"
            ? "Budgets"
            : "Expenses";

  const isInitialLoading = !data && loading;
  const isSearchActive =
    searchOpen &&
    subView !== "all-sources" &&
    subView !== "metrics" &&
    subView !== "budgets";

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-28">
      {/* Top App Bar */}
      {isSearchActive ? (
        <PageHeader>
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={() => setSearchOpen(false)}
            title="Close search"
            aria-label="Close search"
          >
            <ArrowLeft className="size-4" />
          </Button>
          <Input
            type="text"
            enterKeyHint="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search description, source, category..."
            className="min-w-0 flex-1 bg-card"
            autoFocus
          />
          {searchQuery && (
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setSearchQuery("")}
              title="Clear search"
              aria-label="Clear search"
            >
              <X className="size-4" />
            </Button>
          )}
        </PageHeader>
      ) : (
        <PageHeader
          title={headerTitle}
          left={
            subView !== "home" ? (
              <Button
                type="button"
                variant="outline"
                size="icon"
                onClick={() => onSubViewChange("home")}
                title="Back to Home"
                aria-label="Back to Home"
              >
                <ArrowLeft className="size-4" />
              </Button>
            ) : (
              <Button
                type="button"
                variant={searchQuery.trim() ? "default" : "outline"}
                size="icon"
                onClick={() => setSearchOpen(true)}
                title="Search transactions"
                aria-label="Search transactions"
              >
                <Search className="size-4" />
              </Button>
            )
          }
          right={
            <Button
              type="button"
              variant="outline"
              size="icon"
              onClick={() => setMenuOpen(true)}
              title="More options"
              aria-label="More options"
            >
              <MoreHorizontal className="size-4" />
            </Button>
          }
        />
      )}

      <Dialog open={menuOpen} onOpenChange={setMenuOpen}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Options</DialogTitle>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start"
              onClick={() => {
                onToggleDarkMode(!darkMode);
                setMenuOpen(false);
              }}
            >
              {darkMode ? <Sun className="size-4" /> : <Moon className="size-4" />}
              {darkMode ? "Switch to light mode" : "Switch to dark mode"}
            </Button>
            <Button
              type="button"
              variant="outline"
              className="w-full justify-start"
              disabled={loading}
              onClick={() => {
                setMenuOpen(false);
                onRefresh();
              }}
            >
              <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
              Refresh data
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Initial Cold-Start Skeletons */}
      {isInitialLoading && subView === "home" && <HomeDashboardSkeleton />}
      {isInitialLoading && subView === "all-transactions" && (
        <TransactionsListSkeleton />
      )}
      {isInitialLoading && subView === "all-sources" && <SourcesListSkeleton />}
      {isInitialLoading && subView === "metrics" && <MetricsViewSkeleton />}

      {/* Home Hero & KPIs */}
      {!isInitialLoading && subView === "home" && (
        <section className="flex flex-col gap-3">
          <div className="py-3 text-center">
            <div className="mb-2 flex items-center justify-center gap-2 text-sm font-medium text-muted-foreground">
              <span>Total Balance</span>
              <button
                type="button"
                onClick={toggleHideAmounts}
                aria-label={hideAmounts ? "Show amounts" : "Hide amounts"}
                title={hideAmounts ? "Show amounts" : "Hide amounts"}
                className="inline-flex cursor-pointer items-center justify-center rounded-sm text-muted-foreground transition-colors outline-none hover:text-foreground focus-visible:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
              >
                {hideAmounts ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            <MetricAmount size="hero" className="block">
              {hideAmounts ? (
                "•••••"
              ) : (
                <>
                  {heroParts.sign}₱{heroParts.whole}
                  <MetricAmountCents>.{heroParts.cents}</MetricAmountCents>
                </>
              )}
            </MetricAmount>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Card
              role="button"
              tabIndex={0}
              onClick={() => onSubViewChange("all-sources")}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onSubViewChange("all-sources");
                }
              }}
              className="cursor-pointer items-center gap-1 px-3 py-3 text-center transition-colors outline-none hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="mb-2 inline-flex size-7 items-center justify-center rounded-full bg-secondary text-foreground">
                <Landmark className="size-3.5" />
              </span>
              <div className="tabular-nums text-sm font-semibold leading-snug text-foreground">
                {hideAmounts ? "•••••" : formatPesoCompact(kpis.savings)}
              </div>
              <div className="text-xs font-medium text-muted-foreground">
                Savings
              </div>
            </Card>

            <Card
              role="button"
              tabIndex={0}
              onClick={() => navigateToTransactions("Pending", ["Income"])}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  navigateToTransactions("Pending", ["Income"]);
                }
              }}
              className="cursor-pointer items-center gap-1 px-3 py-3 text-center transition-colors outline-none hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="mb-2 inline-flex size-7 items-center justify-center rounded-full bg-secondary text-foreground">
                <ArrowDownLeft className="size-3.5" />
              </span>
              <div className="tabular-nums text-sm font-semibold leading-snug text-foreground">
                {hideAmounts ? "•••••" : formatPesoCompact(kpis.expected)}
              </div>
              <div className="text-xs font-medium text-muted-foreground">
                To receive
              </div>
            </Card>

            <Card
              role="button"
              tabIndex={0}
              onClick={() => navigateToTransactions("Pending", ["Expense"])}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  navigateToTransactions("Pending", ["Expense"]);
                }
              }}
              className="cursor-pointer items-center gap-1 px-3 py-3 text-center transition-colors outline-none hover:bg-secondary/60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              <span className="mb-2 inline-flex size-7 items-center justify-center rounded-full bg-[var(--brand-red-tint)] text-[var(--brand-red)]">
                <AlertCircle className="size-3.5" />
              </span>
              <div className="tabular-nums text-sm font-semibold leading-snug text-foreground">
                {hideAmounts ? "•••••" : formatPesoCompact(kpis.unpaid)}
              </div>
              <div className="text-xs font-medium text-muted-foreground">
                To pay
              </div>
            </Card>
          </div>

          <Card className="flex-row items-center justify-between px-4 py-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-muted-foreground">
                Projected Month-End
              </span>
              <MetricAmount size="compact">
                {hideAmounts
                  ? "•••••"
                  : `${projectedParts.sign}₱${projectedParts.whole}.${projectedParts.cents}`}
              </MetricAmount>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-muted-foreground">
              <span>+ Savings</span>
              <Switch
                checked={kpis.includeSavings}
                onCheckedChange={onToggleIncludeSavings}
              />
            </label>
          </Card>
        </section>
      )}

      {/* Sources List (Home) */}
      {!isInitialLoading && subView === "home" && (
        <Card className="gap-2 pb-2">
          <CardHeader>
            <CardTitle>Sources</CardTitle>
            <CardHeaderLink
              aria-label="View all sources"
              onClick={() => onSubViewChange("all-sources")}
            >
              {sources.length}{" "}
              {sources.length === 1 ? "account" : "accounts"}
            </CardHeaderLink>
          </CardHeader>

          {sources.length === 0 ? (
            <p className="py-3 text-center text-sm text-muted-foreground">
              No sources yet.
            </p>
          ) : (
            <div className="flex flex-col">
              {sources.map((src, idx) => (
                <div key={src.id}>
                  {idx > 0 && <Separator />}
                  <SourceRow
                    source={src}
                    onSelect={onEditSource}
                    hideAmounts={hideAmounts}
                    showType
                  />
                </div>
              ))}
            </div>
          )}
        </Card>
      )}

      {/* Full Sources View (Grouped Inset Cards) */}
      {!isInitialLoading && subView === "all-sources" && (() => {
        const spendableSources = sources.filter((s) => s.type !== "Savings");
        const savingsSources = sources.filter((s) => s.type === "Savings");
        const groups = [
          {
            label: "Spendable",
            items: spendableSources,
            total: spendableSources.reduce((sum, s) => sum + s.currentBalance, 0),
          },
          {
            label: "Savings",
            items: savingsSources,
            total: savingsSources.reduce((sum, s) => sum + s.currentBalance, 0),
          },
        ].filter((g) => g.items.length > 0);

        if (groups.length === 0) {
          return (
            <Card>
              <p className="py-4 text-center text-sm text-muted-foreground">
                No sources yet.
              </p>
            </Card>
          );
        }

        return (
          <div className="flex flex-col gap-4">
            {groups.map((group) => {
              const totalParts = formatPesoParts(group.total);
              return (
                <Card key={group.label} className="gap-2 pb-2">
                  <CardHeader>
                    <CardTitle>{group.label}</CardTitle>
                    <span className="tabular-nums text-xs font-semibold text-muted-foreground">
                      {hideAmounts
                        ? "•••••"
                        : `${totalParts.sign}₱${totalParts.whole}.${totalParts.cents}`}
                    </span>
                  </CardHeader>
                  <div className="flex flex-col">
                    {group.items.map((src, idx) => (
                      <div key={src.id}>
                        {idx > 0 && <Separator />}
                        <SourceRow
                          source={src}
                          onSelect={onEditSource}
                          hideAmounts={hideAmounts}
                          showType={false}
                        />
                      </div>
                    ))}
                  </div>
                </Card>
              );
            })}
          </div>
        );
      })()}

      {/* Metrics Sub-view */}
      {!isInitialLoading && subView === "metrics" && (
        <MetricsViewContent
          summary={metricsSummary}
          transactions={transactions}
          sources={sources}
          categoryStyles={data?.categoryStyles}
          todayIso={todayIso}
          hideAmounts={hideAmounts}
          selectedCatId={selectedMetricCatId}
          onSelectedCatIdChange={onSelectedMetricCatIdChange}
          spendingRange={spendingRange}
          onSpendingRangeChange={onSpendingRangeChange}
          selectedBucketId={selectedSpendingBucketId}
          onSelectedBucketIdChange={onSelectedSpendingBucketIdChange}
          onSelectMonth={setSelectedMetricMonth}
          onSelectTransaction={onEditTransaction}
          onAddCategory={async (name, icon, color, bucket) => {
            await runGas("addCategory", name, icon, color, bucket);
            onRefresh();
          }}
          onUpdateCategory={async (oldName, newName, icon, color, bucket) => {
            if (oldName.toLowerCase() === newName.toLowerCase() && oldName === newName) {
              await runGas("setCategoryStyle", oldName, icon, color, bucket);
            } else {
              await runGas("renameCategory", oldName, newName, icon, color, bucket);
            }
            onRefresh();
          }}
          onDeleteCategory={async (name) => {
            await runGas("deleteCategory", name);
            onRefresh();
          }}
        />
      )}

      {/* Budgets Sub-view */}
      {!isInitialLoading && subView === "budgets" && (
        <BudgetsViewContent
          summary={budgetSummary}
          categoryStyles={data?.categoryStyles}
          hideAmounts={hideAmounts}
          selectedCatId={selectedBudgetCatId}
          onSelectedCatIdChange={onSelectedBudgetCatIdChange}
          onSelectMonth={setSelectedBudgetMonth}
          onSelectTransaction={onEditTransaction}
          onAddPlannedItem={onAddPlannedItem}
          onOpenEditor={onOpenBudgetLimits}
        />
      )}

      {/* Home Metrics & Budget Cards */}
      {!isInitialLoading && subView === "home" && (
        <>
          <HomeMetricsCard
            summary={metricsSummary}
            hideAmounts={hideAmounts}
            onOpenMetrics={() => onSubViewChange("metrics")}
          />
          <HomeBudgetCard
            summary={budgetSummary}
            categoryStyles={data?.categoryStyles}
            hideAmounts={hideAmounts}
            onOpenBudgets={() => onSubViewChange("budgets")}
            onEditBudgets={onOpenBudgetLimits}
          />
        </>
      )}

      {/* Recent / All Transactions */}
      {!isInitialLoading &&
        (subView === "home" || subView === "all-transactions") && (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle>
              {subView === "all-transactions"
                ? "Transactions"
                : "Recent transactions"}
            </CardTitle>
            {subView === "home" ? (
              <CardHeaderLink
                aria-label="View all transactions"
                className="tabular-nums"
                onClick={() => navigateToTransactions("All", [])}
              >
                {filteredTransactions.length}{" "}
                {filteredTransactions.length === 1 ? "entry" : "entries"}
                {showFilteredTotal
                  ? ` · ${hideAmounts ? "•••••" : formatWholePeso(filteredTotal)}`
                  : ""}
              </CardHeaderLink>
            ) : (
              <span className="tabular-nums text-xs font-semibold text-muted-foreground">
                {filteredTransactions.length}{" "}
                {filteredTransactions.length === 1 ? "entry" : "entries"}
                {showFilteredTotal
                  ? ` · ${hideAmounts ? "•••••" : formatWholePeso(filteredTotal)}`
                  : ""}
              </span>
            )}
          </CardHeader>

          {/* Filter Strip */}
          <TransactionFilterStrip
            statusFilter={activeStatusFilter}
            onStatusFilterChange={(picked) => {
              setActiveStatusFilter(picked);
              if (subView === "all-transactions") setCurrentPage(1);
            }}
            typeFilters={activeTypeFilters}
            onTypeFiltersChange={(next) => {
              setActiveTypeFilters(next);
              if (subView === "all-transactions") setCurrentPage(1);
            }}
          />

          {subView === "all-transactions" && (
            <label className="flex cursor-pointer items-center justify-between px-0.5 text-xs font-medium text-muted-foreground">
              <span>Hide future dates</span>
              <Switch
                checked={hideFutureDates}
                onCheckedChange={(checked) => {
                  setHideFutureDates(checked);
                  writeHideFutureDates(checked);
                  setCurrentPage(1);
                  showToast(checked ? "Future dates hidden" : "Future dates shown");
                }}
              />
            </label>
          )}

          <div className="flex flex-col gap-0.5">
            {visibleRecent.map((tx) => (
              <TransactionRow
                key={tx.row}
                tx={tx}
                categoryStyles={data?.categoryStyles}
                onSelect={onEditTransaction}
                hideAmounts={hideAmounts}
              />
            ))}
            {visibleRecent.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No matching transactions.
              </p>
            )}
          </div>

          {subView === "all-transactions" && (
            <TransactionPagination
              currentPage={safePage}
              totalItems={filteredTransactions.length}
              pageSize={ALL_TRANSACTIONS_PAGE_SIZE}
              onPageChange={setCurrentPage}
            />
          )}
        </Card>
      )}

      {/* Floating Bottom Dock */}
      <div className="pointer-events-none fixed right-0 bottom-0 left-0 z-40 mx-auto flex max-w-[432px] items-center justify-center bg-gradient-to-t from-background via-background/95 to-transparent px-4 pt-4 pb-5">
        {subView === "all-sources" ? (
          <Button
            type="button"
            className="pointer-events-auto w-full"
            onClick={() => onEditSource(null)}
          >
            <Plus className="size-4" />
            Add Source
          </Button>
        ) : (
          <Button
            type="button"
            className="pointer-events-auto w-full"
            onClick={onNewEntry}
          >
            <Plus className="size-4" />
            New Entry
          </Button>
        )}
      </div>
    </div>
  );
}
