import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Landmark,
  Moon,
  MoreHorizontal,
  Plus,
  RefreshCw,
  Search,
  Sun,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SourceAvatar, getSourceCardClass } from "@/components/finance/Icons";
import {
  HomeMetricsCard,
  MetricsViewContent,
  computeMetricsSummary,
} from "@/components/finance/MetricsView";
import { PageHeader } from "@/components/finance/PageHeader";
import {
  HomeDashboardSkeleton,
  SourcesListSkeleton,
  TransactionsListSkeleton,
} from "@/components/finance/Skeletons";
import { formatPesoCompact, formatPesoParts } from "@/lib/gas";
import type { HomeDashboardData, SourceItem, Transaction } from "@/types/finance";

export type HomeSubView = "home" | "all-transactions" | "all-sources" | "metrics";

interface HomeViewProps {
  data: HomeDashboardData | null;
  loading: boolean;
  subView: HomeSubView;
  onSubViewChange: (view: HomeSubView) => void;
  searchOpen: boolean;
  onSearchOpenChange: (open: boolean | ((prev: boolean) => boolean)) => void;
  searchQuery: string;
  onSearchQueryChange: (query: string) => void;
  onRefresh: () => void;
  hideAmounts: boolean;
  onToggleHideAmounts: (next: boolean) => void;
  darkMode: boolean;
  onToggleDarkMode: (next: boolean) => void;
  onToggleIncludeSavings: (next: boolean) => void;
  onMarkPaid: (row: number) => void;
  onNewEntry: () => void;
  onEditTransaction: (tx: Transaction) => void;
  onEditSource: (source: SourceItem | null) => void;
}

const SHEET_URL =
  "https://docs.google.com/spreadsheets/d/1zGsdHthSIj3ssypEpSt0McRdNKK0bRrIoQwW70Uk6jA/edit#gid=728913347";

export function HomeView({
  data,
  loading,
  subView,
  onSubViewChange,
  searchOpen,
  onSearchOpenChange: setSearchOpen,
  searchQuery,
  onSearchQueryChange: setSearchQuery,
  onRefresh,
  hideAmounts,
  onToggleHideAmounts,
  darkMode,
  onToggleDarkMode,
  onToggleIncludeSavings,
  onMarkPaid,
  onNewEntry,
  onEditTransaction,
  onEditSource,
}: HomeViewProps) {
  const [statusFilter, setStatusFilter] = useState<"All" | "Pending">("All");
  const [typeFilters, setTypeFilters] = useState<string[]>([]);
  const [allStatusFilter, setAllStatusFilter] = useState<"All" | "Pending">("All");
  const [allTypeFilters, setAllTypeFilters] = useState<string[]>([]);
  const [hideFutureDates, setHideFutureDates] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [selectedMetricMonth, setSelectedMetricMonth] = useState<string | undefined>(
    undefined,
  );

  const toggleHideAmounts = () => {
    onToggleHideAmounts(!hideAmounts);
  };

  const activeStatusFilter =
    subView === "all-transactions" ? allStatusFilter : statusFilter;
  const activeTypeFilters =
    subView === "all-transactions" ? allTypeFilters : typeFilters;
  const setActiveStatusFilter =
    subView === "all-transactions" ? setAllStatusFilter : setStatusFilter;

  const transactions = data?.transactions ?? [];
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
    setHideFutureDates(false);
    onSubViewChange("all-transactions");
  };

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return transactions.filter((tx) => {
      if (
        activeStatusFilter === "Pending" &&
        tx.status !== "Unpaid" &&
        tx.status !== "Expected"
      )
        return false;
      if (activeTypeFilters.length > 0 && !activeTypeFilters.includes(tx.type)) return false;
      if (subView === "all-transactions" && hideFutureDates && todayIso && tx.dateIso > todayIso) return false;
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
  }, [transactions, activeStatusFilter, activeTypeFilters, subView, hideFutureDates, todayIso, searchQuery]);

  const todayTransactions = useMemo(
    () =>
      filteredTransactions.filter((tx) => todayIso && tx.dateIso === todayIso),
    [filteredTransactions, todayIso],
  );

  const visibleRecent = useMemo(
    () =>
      subView === "all-transactions"
        ? filteredTransactions
        : filteredTransactions.slice(0, 12),
    [filteredTransactions, subView],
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

  const heroParts = formatPesoParts(kpis.availableCash);
  const projectedParts = formatPesoParts(kpis.projectedMonthEnd);

  const headerTitle =
    subView === "all-transactions"
      ? "All Transactions"
      : subView === "all-sources"
        ? "Sources"
        : subView === "metrics"
          ? "Metrics"
          : "Expenses";

  const headerSubtitle =
    subView === "all-sources"
      ? `${sources.length} ${sources.length === 1 ? "account" : "accounts"}`
      : data?.monthLabel || "Monthly Cashflow";

  const isInitialLoading = !data && loading;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-28">
      {/* Top App Bar */}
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
              variant={searchOpen ? "default" : "outline"}
              size="icon"
              onClick={() => setSearchOpen((v) => !v)}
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

      {/* Collapsible Search */}
      {searchOpen && subView !== "all-sources" && subView !== "metrics" && (
        <Input
          type="search"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Search description, source, category, store..."
          className="bg-card"
          autoFocus
        />
      )}

      {/* Initial Cold-Start Skeletons */}
      {isInitialLoading && subView === "home" && <HomeDashboardSkeleton />}
      {isInitialLoading && subView === "all-transactions" && (
        <TransactionsListSkeleton />
      )}
      {isInitialLoading && subView === "all-sources" && <SourcesListSkeleton />}
      {isInitialLoading && subView === "metrics" && <HomeDashboardSkeleton />}

      {/* Home Hero & KPIs */}
      {!isInitialLoading && subView === "home" && (
        <section className="flex flex-col gap-3">
          <div className="py-1 text-center">
            <div className="mb-1 flex items-center justify-center gap-1.5 text-sm font-medium text-muted-foreground">
              <span>Total Balance</span>
              <button
                type="button"
                onClick={toggleHideAmounts}
                aria-label={hideAmounts ? "Show amounts" : "Hide amounts"}
                title={hideAmounts ? "Show amounts" : "Hide amounts"}
                className="inline-flex cursor-pointer items-center justify-center text-muted-foreground transition-colors hover:text-foreground outline-none focus-visible:text-foreground"
              >
                {hideAmounts ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </button>
            </div>
            <div className="tabular-nums text-4xl font-semibold leading-tight tracking-tight text-foreground">
              {hideAmounts ? (
                "•••••"
              ) : (
                <>
                  {heroParts.sign}₱{heroParts.whole}
                  <span className="text-2xl font-medium text-muted-foreground">
                    .{heroParts.cents}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2">
            <Card
              role="button"
              tabIndex={0}
              onClick={() => navigateToTransactions("All", ["Savings"])}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  navigateToTransactions("All", ["Savings"]);
                }
              }}
              className="cursor-pointer items-center gap-0.5 rounded-xl px-2.5 py-3 text-center transition-colors hover:bg-secondary/60"
            >
              <span className="mb-1 inline-flex size-7 items-center justify-center rounded-full bg-secondary text-foreground">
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
              className="cursor-pointer items-center gap-0.5 rounded-xl px-2.5 py-3 text-center transition-colors hover:bg-secondary/60"
            >
              <span className="mb-1 inline-flex size-7 items-center justify-center rounded-full bg-secondary text-foreground">
                <ArrowDownLeft className="size-3.5" />
              </span>
              <div className="tabular-nums text-sm font-semibold leading-snug text-foreground">
                {hideAmounts ? "•••••" : formatPesoCompact(kpis.expected)}
              </div>
              <div className="text-xs font-medium text-muted-foreground">
                Expected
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
              className="cursor-pointer items-center gap-0.5 rounded-xl px-2.5 py-3 text-center transition-colors hover:bg-secondary/60"
            >
              <span className="mb-1 inline-flex size-7 items-center justify-center rounded-full bg-[var(--brand-red-tint)] text-[var(--brand-red)]">
                <AlertCircle className="size-3.5" />
              </span>
              <div className="tabular-nums text-sm font-semibold leading-snug text-foreground">
                {hideAmounts ? "•••••" : formatPesoCompact(kpis.unpaid)}
              </div>
              <div className="text-xs font-medium text-muted-foreground">
                Unpaid
              </div>
            </Card>
          </div>

          <Card className="flex-row items-center justify-between rounded-xl px-4 py-3.5">
            <div className="flex flex-col gap-0.5">
              <span className="text-xs font-medium text-muted-foreground">
                Projected Month-End
              </span>
              <span className="tabular-nums text-lg font-semibold leading-snug text-foreground">
                {hideAmounts
                  ? "•••••"
                  : `${projectedParts.sign}₱${projectedParts.whole}.${projectedParts.cents}`}
              </span>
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

      {/* Sources Carousel (Home) or Full Sources List */}
      {!isInitialLoading && (subView === "home" || subView === "all-sources") && (
        <Card className="gap-3">
          {subView === "home" && (
            <CardHeader>
              <CardTitle>Sources</CardTitle>
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-muted-foreground">
                  {sources.length}{" "}
                  {sources.length === 1 ? "account" : "accounts"}
                </span>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="-my-1.5 -mr-2"
                  aria-label="View all sources"
                  onClick={() => onSubViewChange("all-sources")}
                >
                  <ChevronRight className="size-4" />
                </Button>
              </div>
            </CardHeader>
          )}

          <div
            className={
              subView === "all-sources"
                ? "flex flex-col gap-2.5"
                : "no-scrollbar flex snap-x snap-proximity gap-2.5 overflow-x-auto pb-1"
            }
          >
            {sources.map((src) => {
              const parts = formatPesoParts(src.currentBalance);
              return (
                <button
                  key={src.id}
                  type="button"
                  onClick={() => onEditSource(src)}
                  className={`flex cursor-pointer flex-col justify-between gap-2 rounded-lg border border-border p-3.5 text-left transition-colors ${getSourceCardClass(
                    src.name,
                  )} ${
                    subView === "all-sources"
                      ? "w-full"
                      : "min-w-[80%] shrink-0 snap-start"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <SourceAvatar name={src.name} size="sm" />
                      <span className="text-sm font-semibold text-muted-foreground">
                        {src.name}
                      </span>
                    </div>
                    <Badge
                      variant={src.type === "Savings" ? "default" : "primary"}
                    >
                      {src.type}
                    </Badge>
                  </div>
                  <div className="tabular-nums text-2xl font-semibold tracking-tight text-foreground">
                    {hideAmounts ? (
                      "•••••"
                    ) : (
                      <>
                        {parts.sign}₱{parts.whole}
                        <span className="text-sm text-muted-foreground">
                          .{parts.cents}
                        </span>
                      </>
                    )}
                  </div>
                </button>
              );
            })}
            {sources.length === 0 && (
              <p className="py-2 text-center text-sm text-muted-foreground">
                No sources yet.
              </p>
            )}
          </div>
        </Card>
      )}

      {/* Metrics Sub-view */}
      {!isInitialLoading && subView === "metrics" && (
        <MetricsViewContent
          summary={metricsSummary}
          hideAmounts={hideAmounts}
          onSelectMonth={setSelectedMetricMonth}
          onSelectTransaction={onEditTransaction}
        />
      )}

      {/* Home Metrics Card */}
      {!isInitialLoading && subView === "home" && (
        <HomeMetricsCard
          summary={metricsSummary}
          hideAmounts={hideAmounts}
          onOpenMetrics={() => onSubViewChange("metrics")}
        />
      )}

      {/* Today's Transactions */}
      {!isInitialLoading && subView === "home" && todayTransactions.length > 0 && (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle>Today&apos;s transactions</CardTitle>
            <span className="text-xs font-semibold text-muted-foreground">
              {todayTransactions.length}{" "}
              {todayTransactions.length === 1 ? "entry" : "entries"}
            </span>
          </CardHeader>
          <div className="flex flex-col gap-0.5">
            {todayTransactions.map((tx) => (
              <TransactionRow
                key={`today-${tx.row}`}
                tx={tx}
                onSelect={onEditTransaction}
                onMarkPaid={onMarkPaid}
              />
            ))}
          </div>
        </Card>
      )}

      {/* Recent / All Transactions */}
      {!isInitialLoading && subView !== "all-sources" && subView !== "metrics" && (
        <Card className="gap-3">
          <CardHeader>
            <CardTitle>
              {subView === "all-transactions"
                ? "Transactions"
                : "Recent transactions"}
            </CardTitle>
            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-muted-foreground">
                {filteredTransactions.length}{" "}
                {filteredTransactions.length === 1 ? "entry" : "entries"}
              </span>
              {subView === "home" && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="-my-1.5 -mr-2"
                  aria-label="View all transactions"
                  onClick={() => navigateToTransactions("All", [])}
                >
                  <ChevronRight className="size-4" />
                </Button>
              )}
            </div>
          </CardHeader>

          {/* Filter Strip */}
          <div className="no-scrollbar flex w-full items-center gap-1.5 overflow-x-auto pb-0.5">
            <ToggleGroup<"All" | "Pending">
              value={[activeStatusFilter]}
              onValueChange={(next) => {
                const picked = next[0];
                if (picked) setActiveStatusFilter(picked);
              }}
              aria-label="Filter by status"
              className="shrink-0"
            >
              {(["All", "Pending"] as const).map((tab) => (
                <ToggleGroupItem key={tab} value={tab}>
                  {tab}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
            <Separator orientation="vertical" className="mx-0.5" />
            <ToggleGroup<string>
              multiple
              value={activeTypeFilters}
              onValueChange={setActiveTypeFilters}
              aria-label="Filter by type"
              className="flex-1"
            >
              {(
                [
                  { value: "Expense", label: "Expenses", variant: "expense" },
                  { value: "Income", label: "Income", variant: "income" },
                  { value: "Savings", label: "Savings", variant: "savings" },
                ] as const
              ).map((item) => (
                <ToggleGroupItem
                  key={item.value}
                  value={item.value}
                  variant={item.variant}
                  className="flex-1"
                >
                  {item.label}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          </div>

          {subView === "all-transactions" && (
            <label className="flex cursor-pointer items-center justify-between px-0.5 text-xs font-semibold text-muted-foreground">
              <span>Hide future dates</span>
              <Switch
                checked={hideFutureDates}
                onCheckedChange={setHideFutureDates}
              />
            </label>
          )}

          <div className="flex flex-col gap-0.5">
            {visibleRecent.map((tx) => (
              <TransactionRow
                key={tx.row}
                tx={tx}
                onSelect={onEditTransaction}
                onMarkPaid={onMarkPaid}
              />
            ))}
            {visibleRecent.length === 0 && (
              <p className="py-6 text-center text-sm text-muted-foreground">
                No matching transactions.
              </p>
            )}
          </div>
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

function TransactionRow({
  tx,
  onSelect,
  onMarkPaid,
}: {
  tx: Transaction;
  onSelect: (tx: Transaction) => void;
  onMarkPaid: (row: number) => void;
}) {
  const isInflow = tx.type === "Income" || tx.type === "Starting Cash";
  const isUnpaid = tx.status === "Unpaid";
  const initial = (tx.description || "?").charAt(0).toUpperCase();

  return (
    <button
      type="button"
      onClick={() => onSelect(tx)}
      className="-mx-2 flex w-[calc(100%+1rem)] cursor-pointer items-center justify-between gap-3 rounded-md px-2 py-2.5 text-left transition-colors outline-none hover:bg-secondary active:bg-accent focus-visible:outline-2 focus-visible:-outline-offset-1 focus-visible:outline-ring"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
            isInflow
              ? "bg-[#e9f7ee] text-[#146c2e] dark:bg-emerald-950/60 dark:text-emerald-400"
              : isUnpaid
                ? "bg-[var(--brand-red-tint)] text-[var(--brand-red)]"
                : "bg-secondary text-foreground"
          }`}
        >
          {initial}
        </span>

        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-medium text-foreground">
            {tx.description}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs text-muted-foreground">
            <span className="truncate">
              {tx.dateLabel} · {tx.account}
            </span>
            {isUnpaid ? (
              <Badge variant="primary">Unpaid</Badge>
            ) : tx.status !== "Paid" ? (
              <Badge variant="outline">{tx.status}</Badge>
            ) : null}
          </div>
        </div>
      </div>

      <div className="shrink-0 text-right">
        <div
          className={`tabular-nums text-sm font-semibold ${
            isInflow ? "text-[#146c2e] dark:text-emerald-400" : "text-foreground"
          }`}
        >
          {isInflow ? "+" : "-"}
          {formatPesoCompact(tx.amount)}
        </div>
        {tx.category && (
          <div className="mt-0.5 text-[11px] font-medium text-[var(--ink-3)]">
            {tx.category}
          </div>
        )}
      </div>
    </button>
  );
}
