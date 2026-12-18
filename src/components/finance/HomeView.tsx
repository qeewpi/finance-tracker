import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowDownLeft,
  ArrowLeft,
  ChevronDown,
  ChevronRight,
  Eye,
  EyeOff,
  Landmark,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from "@/components/ui/collapsible";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { SourceAvatar, getSourceCardClass } from "@/components/finance/Icons";
import {
  HomeDashboardSkeleton,
  SourcesListSkeleton,
  TransactionsListSkeleton,
} from "@/components/finance/Skeletons";
import { formatPesoCompact, formatPesoParts } from "@/lib/gas";
import type { HomeDashboardData, SourceItem, Transaction } from "@/types/finance";

export type HomeSubView = "home" | "all-transactions" | "all-sources";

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
  onToggleIncludeSavings,
  onMarkPaid,
  onNewEntry,
  onEditTransaction,
  onEditSource,
}: HomeViewProps) {
  const [sourcesOpen, setSourcesOpen] = useState(false);
  const [statusFilter, setStatusFilter] = useState<"All" | "Pending">("All");
  const [typeFilters, setTypeFilters] = useState<string[]>([]);
  const [allStatusFilter, setAllStatusFilter] = useState<"All" | "Pending">("All");
  const [allTypeFilters, setAllTypeFilters] = useState<string[]>([]);
  const [hideFutureDates, setHideFutureDates] = useState(false);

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

  const heroParts = formatPesoParts(kpis.availableCash);
  const projectedParts = formatPesoParts(kpis.projectedMonthEnd);

  const headerTitle =
    subView === "all-transactions"
      ? "All Transactions"
      : subView === "all-sources"
        ? "Sources"
        : "Expenses";

  const headerSubtitle =
    subView === "all-sources"
      ? `${sources.length} ${sources.length === 1 ? "account" : "accounts"}`
      : data?.monthLabel || "Monthly Cashflow";

  const isInitialLoading = !data && loading;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-[432px] flex-col gap-4 px-4 pt-3 pb-28">
      {/* Top App Bar */}
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-[22px] font-bold tracking-tight text-foreground">
            {headerTitle}
          </h1>
          {isInitialLoading ? (
            <Skeleton className="mt-1 h-3.5 w-24 rounded-md" />
          ) : (
            <p className="text-xs font-semibold text-muted-foreground">
              {headerSubtitle}
            </p>
          )}
        </div>
        <div className="flex items-center gap-2">
          {subView !== "home" && (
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
          )}
          {subView !== "all-sources" && (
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
          )}
          <Button
            type="button"
            variant="outline"
            size="icon"
            onClick={onRefresh}
            disabled={loading}
            title="Refresh"
            aria-label="Refresh"
          >
            <RefreshCw className={`size-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </header>

      {/* Collapsible Search */}
      {searchOpen && subView !== "all-sources" && (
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

      {/* Home Hero & KPIs */}
      {!isInitialLoading && subView === "home" && (
        <section className="flex flex-col gap-3">
          <div className="py-1 text-center">
            <div className="mb-1.5 flex items-center justify-center gap-1 text-[15px] font-semibold text-muted-foreground">
              <span>Total Balance</span>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                onClick={toggleHideAmounts}
                aria-label={hideAmounts ? "Show amounts" : "Hide amounts"}
                title={hideAmounts ? "Show amounts" : "Hide amounts"}
              >
                {hideAmounts ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
              </Button>
            </div>
            <div className="tabular-nums text-[44px] font-bold leading-[1.05] tracking-[-0.055em] text-foreground">
              {hideAmounts ? (
                "•••••"
              ) : (
                <>
                  {heroParts.sign}₱{heroParts.whole}
                  <span className="text-[26.5px] text-muted-foreground">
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
              className="cursor-pointer items-center gap-0.5 rounded-[28px] px-2.5 py-3 text-center transition-all hover:bg-accent/50 active:scale-[0.98]"
            >
              <span className="mb-1 inline-flex size-7 items-center justify-center rounded-full bg-secondary text-foreground">
                <Landmark className="size-3.5" />
              </span>
              <div className="tabular-nums text-[15px] font-semibold leading-[1.2] text-foreground">
                {hideAmounts ? "•••••" : formatPesoCompact(kpis.savings)}
              </div>
              <div className="text-[12.5px] font-semibold leading-[1.2] text-muted-foreground">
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
              className="cursor-pointer items-center gap-0.5 rounded-[28px] px-2.5 py-3 text-center transition-all hover:bg-accent/50 active:scale-[0.98]"
            >
              <span className="mb-1 inline-flex size-7 items-center justify-center rounded-full bg-secondary text-foreground">
                <ArrowDownLeft className="size-3.5" />
              </span>
              <div className="tabular-nums text-[15px] font-semibold leading-[1.2] text-foreground">
                {hideAmounts ? "•••••" : formatPesoCompact(kpis.expected)}
              </div>
              <div className="text-[12.5px] font-semibold leading-[1.2] text-muted-foreground">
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
              className="cursor-pointer items-center gap-0.5 rounded-[28px] px-2.5 py-3 text-center transition-all hover:bg-accent/50 active:scale-[0.98]"
            >
              <span className="mb-1 inline-flex size-7 items-center justify-center rounded-full bg-[#ffecee] text-[#e0192d]">
                <AlertCircle className="size-3.5" />
              </span>
              <div className="tabular-nums text-[15px] font-semibold leading-[1.2] text-foreground">
                {hideAmounts ? "•••••" : formatPesoCompact(kpis.unpaid)}
              </div>
              <div className="text-[12.5px] font-semibold leading-[1.2] text-muted-foreground">
                Unpaid
              </div>
            </Card>
          </div>

          <Card className="flex-row items-center justify-between rounded-[28px] px-5 py-4">
            <div className="flex flex-col gap-1">
              <span className="text-[12.5px] font-semibold leading-[1.2] text-muted-foreground">
                Projected Month-End
              </span>
              <span className="tabular-nums text-[18px] font-bold leading-[1.2] text-foreground">
                {hideAmounts
                  ? "•••••"
                  : `${projectedParts.sign}₱${projectedParts.whole}.${projectedParts.cents}`}
              </span>
            </div>
            <label className="flex cursor-pointer items-center gap-2 text-[12.5px] font-semibold text-muted-foreground">
              <span>+ Savings</span>
              <Switch
                checked={kpis.includeSavings}
                onCheckedChange={onToggleIncludeSavings}
              />
            </label>
          </Card>
        </section>
      )}

      {/* Sources Drawer (Home) or Full Sources List */}
      {!isInitialLoading && (subView === "home" || subView === "all-sources") && (
        <Card className="gap-3 px-5 py-4">
          <Collapsible
            open={subView === "all-sources" || sourcesOpen}
            onOpenChange={(open) => {
              if (subView === "home") setSourcesOpen(open);
            }}
            className="flex flex-col gap-3"
          >
            {subView === "home" && (
              <CollapsibleTrigger>
                <span className="text-[15.5px] font-semibold leading-[1.2] tracking-[-0.045em] text-foreground">
                  Sources
                </span>
                <div className="flex items-center gap-1.5">
                  <div className="flex items-center -space-x-1">
                    {sources.slice(0, 4).map((src) => (
                      <SourceAvatar key={src.id} name={src.name} size="sm" />
                    ))}
                  </div>
                  <ChevronDown
                    className={`size-4 text-muted-foreground transition-transform ${
                      sourcesOpen ? "rotate-180" : ""
                    }`}
                  />
                </div>
              </CollapsibleTrigger>
            )}

            <CollapsiblePanel>
              <div className="flex flex-col gap-3">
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
                        className={`flex cursor-pointer flex-col justify-between gap-2 rounded-[22px] p-3.5 text-left transition-colors ${getSourceCardClass(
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
                        <div className="tabular-nums text-2xl font-bold tracking-tight text-foreground">
                          {parts.sign}₱{parts.whole}
                          <span className="text-sm text-muted-foreground">
                            .{parts.cents}
                          </span>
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

                {subView === "home" && (
                  <div className="flex justify-end">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="-mr-2.5"
                      aria-label="View all sources"
                      onClick={() => onSubViewChange("all-sources")}
                    >
                      <ChevronRight className="size-4" />
                    </Button>
                  </div>
                )}
              </div>
            </CollapsiblePanel>
          </Collapsible>
        </Card>
      )}

      {/* Today's Transactions */}
      {!isInitialLoading && subView === "home" && todayTransactions.length > 0 && (
        <Card className="gap-4">
          <div className="flex items-center justify-between">
            <span className="text-[15.5px] font-semibold leading-[1.2] tracking-[-0.045em] text-foreground">
              Today&apos;s transactions
            </span>
            <span className="text-xs font-semibold text-muted-foreground">
              {todayTransactions.length}{" "}
              {todayTransactions.length === 1 ? "entry" : "entries"}
            </span>
          </div>
          <div className="divide-y divide-border/50">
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
      {!isInitialLoading && subView !== "all-sources" && (
        <Card className="gap-3">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[15.5px] font-semibold leading-[1.2] tracking-[-0.045em] text-foreground">
              {subView === "all-transactions"
                ? "Transactions"
                : "Recent transactions"}
            </span>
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
                  className="-mr-2.5"
                  aria-label="View all transactions"
                  onClick={() => navigateToTransactions("All", [])}
                >
                  <ChevronRight className="size-4" />
                </Button>
              )}
            </div>
          </div>

          {/* Filter Strip */}
          <div className="no-scrollbar flex items-center gap-1.5 overflow-x-auto pb-0.5">
            <ToggleGroup<"All" | "Pending">
              value={[activeStatusFilter]}
              onValueChange={(next) => {
                const picked = next[0];
                if (picked) setActiveStatusFilter(picked);
              }}
              aria-label="Filter by status"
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
            >
              {(["Expense", "Income", "Savings"] as const).map((t) => (
                <ToggleGroupItem key={t} value={t} variant="primary">
                  {t === "Expense" ? "Expenses" : t}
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

          <div className="divide-y divide-border/50">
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
    <div
      role="button"
      tabIndex={0}
      onClick={() => onSelect(tx)}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          onSelect(tx);
        }
      }}
      className="flex cursor-pointer items-center justify-between gap-3 py-3 transition-colors hover:bg-secondary/60 px-2 -mx-2"
    >
      <div className="flex min-w-0 flex-1 items-center gap-3">
        <span
          className={`inline-flex size-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${
            isInflow
              ? "bg-[#e9f7ee] text-[#146c2e]"
              : isUnpaid
                ? "bg-[#ffecee] text-[#e0192d]"
                : "bg-secondary text-foreground"
          }`}
        >
          {initial}
        </span>

        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold text-foreground">
            {tx.description}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5 text-xs font-medium text-muted-foreground">
            <span className="truncate">
              {tx.dateLabel} · {tx.account}
            </span>
            {isUnpaid ? (
              <Badge variant="primary" className="px-2 py-0.5 text-[11px]">
                Unpaid
              </Badge>
            ) : tx.status !== "Paid" ? (
              <Badge variant="outline" className="px-1.5 py-0 text-[10px]">
                {tx.status}
              </Badge>
            ) : null}
          </div>
        </div>
      </div>

      <div className="shrink-0 text-right">
        <div
          className={`tabular-nums text-[15px] font-semibold ${
            isInflow ? "text-[#146c2e]" : "text-foreground"
          }`}
        >
          {isInflow ? "+" : "-"}
          {formatPesoCompact(tx.amount)}
        </div>
        {tx.category && (
          <div className="mt-0.5 text-[11px] font-medium text-[#a1a1a6]">
            {tx.category}
          </div>
        )}
      </div>
    </div>
  );
}
