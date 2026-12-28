import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  BudgetLimitsView,
  computeBudgetSummary,
} from "@/components/finance/BudgetsView";
import {
  CategoryManagerView,
  type ManagedCategoryItem,
} from "@/components/finance/CategoryManagerView";
import { ExpenseFormView } from "@/components/finance/ExpenseFormView";
import { HomeView, type HomeSubView } from "@/components/finance/HomeView";
import { resolveCategoryStyle } from "@/components/finance/Icons";
import type { SpendingRange } from "@/components/finance/MetricsView";
import { SourceDetailView } from "@/components/finance/SourceDetailView";
import {
  AppToastProvider,
  dismissToast,
  showLoadingToast,
  showToast,
} from "@/components/ui/toast";
import { runGas } from "@/lib/gas";
import type {
  AppBootstrapData,
  BudgetBucket,
  BudgetRule,
  ExpenseEntryPayload,
  HomeDashboardData,
  SourceItem,
  Transaction,
} from "@/types/finance";

type RouteState =
  | { view: "home"; subView: HomeSubView }
  | {
      view: "form";
      editingTx: Transaction | null;
      prefill?: { category?: string; status?: string; type?: string } | null;
      returnTo: HomeSubView;
    }
  | { view: "source-detail"; source: SourceItem | null; returnTo: HomeSubView }
  | { view: "budget-limits"; returnTo: HomeSubView }
  | {
      view: "categories";
      returnTo:
        | { view: "home"; subView: HomeSubView }
        | { view: "budget-limits"; returnTo: HomeSubView };
    };

const CACHE_KEY_HOME = "home_dashboard_v2";
const CACHE_KEY_BOOTSTRAP = "bootstrap_data_v2";
const STORAGE_KEY_HIDE_AMOUNTS = "ft_hide_amounts";
const STORAGE_KEY_DARK_MODE = "ft_dark_mode";

function readBoolStorage(key: string): boolean {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeBoolStorage(key: string, next: boolean) {
  try {
    localStorage.setItem(key, next ? "1" : "0");
  } catch {
    // Ignore storage errors
  }
}

function readCache<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, value: unknown) {
  try {
    sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota errors
  }
}

function getRouteKey(route: RouteState): string {
  return route.view === "home" ? `home:${route.subView}` : route.view;
}

export function App({ initialRoute = "home" }: { initialRoute?: string }) {
  const [route, setRoute] = useState<RouteState>(() =>
    initialRoute === "form"
      ? { view: "form", editingTx: null, returnTo: "home" }
      : { view: "home", subView: "home" },
  );
  const scrollPositionsRef = useRef<Record<string, number>>({});
  const pendingScrollTopRef = useRef<number | null>(null);
  const routeRef = useRef(route);
  routeRef.current = route;

  const navigateTo = useCallback(
    (next: RouteState, options?: { restoreScroll?: boolean }) => {
      scrollPositionsRef.current[getRouteKey(routeRef.current)] = window.scrollY;
      pendingScrollTopRef.current = options?.restoreScroll
        ? (scrollPositionsRef.current[getRouteKey(next)] ?? 0)
        : 0;
      setRoute(next);
    },
    [],
  );

  useEffect(() => {
    const targetTop = pendingScrollTopRef.current;
    if (targetTop === null) return;
    pendingScrollTopRef.current = null;
    const frameId = requestAnimationFrame(() => {
      window.scrollTo({ top: targetTop, behavior: "instant" });
    });
    return () => cancelAnimationFrame(frameId);
  }, [route]);

  const [homeData, setHomeData] = useState<HomeDashboardData | null>(() =>
    readCache<HomeDashboardData>(CACHE_KEY_HOME),
  );
  const [bootstrap, setBootstrap] = useState<AppBootstrapData | null>(() =>
    readCache<AppBootstrapData>(CACHE_KEY_BOOTSTRAP),
  );
  const [loading, setLoading] = useState(
    () => !readCache<HomeDashboardData>(CACHE_KEY_HOME),
  );
  const [bootstrapLoading, setBootstrapLoading] = useState(
    () => !readCache<AppBootstrapData>(CACHE_KEY_BOOTSTRAP),
  );
  const [saving, setSaving] = useState(false);
  const [hideAmounts, setHideAmounts] = useState<boolean>(
    () => homeData?.hideAmounts ?? readBoolStorage(STORAGE_KEY_HIDE_AMOUNTS),
  );
  const hideAmountsRef = useRef(hideAmounts);
  const hideAmountsVersionRef = useRef(0);
  const [darkMode, setDarkMode] = useState<boolean>(
    () =>
      homeData?.darkMode ??
      (document.documentElement.classList.contains("dark") ||
        readBoolStorage(STORAGE_KEY_DARK_MODE)),
  );
  const darkModeRef = useRef(darkMode);
  const darkModeVersionRef = useRef(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedMetricMonth, setSelectedMetricMonth] = useState<string | undefined>(
    undefined,
  );
  const [selectedMetricCatId, setSelectedMetricCatId] = useState<string | null>(null);
  const [selectedBudgetMonth, setSelectedBudgetMonth] = useState<string | undefined>(
    undefined,
  );
  const [selectedBudgetCatId, setSelectedBudgetCatId] = useState<string | null>(null);
  const [spendingRange, setSpendingRange] = useState<SpendingRange>("W");
  const [selectedSpendingBucketId, setSelectedSpendingBucketId] = useState<string | null>(
    null,
  );

  useEffect(() => {
    document.documentElement.classList.toggle("dark", darkMode);
  }, [darkMode]);

  const applyHideAmountsState = useCallback((value: boolean, syncHomeData = true) => {
    hideAmountsRef.current = value;
    setHideAmounts(value);
    writeBoolStorage(STORAGE_KEY_HIDE_AMOUNTS, value);
    if (!syncHomeData) return;
    setHomeData((curr) => {
      if (!curr) return curr;
      const updated = { ...curr, hideAmounts: value };
      writeCache(CACHE_KEY_HOME, updated);
      return updated;
    });
  }, []);

  const applyDarkModeState = useCallback((value: boolean, syncHomeData = true) => {
    darkModeRef.current = value;
    setDarkMode(value);
    writeBoolStorage(STORAGE_KEY_DARK_MODE, value);
    document.documentElement.classList.toggle("dark", value);
    if (!syncHomeData) return;
    setHomeData((curr) => {
      if (!curr) return curr;
      const updated = { ...curr, darkMode: value };
      writeCache(CACHE_KEY_HOME, updated);
      return updated;
    });
  }, []);

  const loadHome = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      const hideVerAtStart = hideAmountsVersionRef.current;
      const darkVerAtStart = darkModeVersionRef.current;
      try {
        const fresh = await runGas<HomeDashboardData>(
          "getHomeDashboardData",
          forceRefresh,
        );
        let resolvedFresh = fresh;
        if (hideVerAtStart === hideAmountsVersionRef.current) {
          if (typeof fresh.hideAmounts === "boolean") {
            applyHideAmountsState(fresh.hideAmounts, false);
          }
        } else {
          resolvedFresh = {
            ...resolvedFresh,
            hideAmounts: hideAmountsRef.current,
          };
        }
        if (darkVerAtStart === darkModeVersionRef.current) {
          if (typeof fresh.darkMode === "boolean") {
            applyDarkModeState(fresh.darkMode, false);
          }
        } else {
          resolvedFresh = {
            ...resolvedFresh,
            darkMode: darkModeRef.current,
          };
        }
        setHomeData(resolvedFresh);
        writeCache(CACHE_KEY_HOME, resolvedFresh);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : "Failed to load expenses",
          true,
        );
      } finally {
        setLoading(false);
      }
    },
    [applyHideAmountsState, applyDarkModeState],
  );

  const loadBootstrap = useCallback(
    async (forceRefresh = false) => {
      setBootstrapLoading(true);
      try {
        const fresh = await runGas<AppBootstrapData>(
          "getAppBootstrapData",
          forceRefresh,
        );
        setBootstrap(fresh);
        writeCache(CACHE_KEY_BOOTSTRAP, fresh);
      } catch (err) {
        showToast(
          err instanceof Error ? err.message : "Failed to load form options",
          true,
        );
      } finally {
        setBootstrapLoading(false);
      }
    },
    [],
  );

  useEffect(() => {
    loadHome(false);
    loadBootstrap(false);
  }, [loadHome, loadBootstrap]);

  const handleToggleIncludeSavings = async (next: boolean) => {
    if (!homeData) return;
    const prev = homeData;
    setHomeData({
      ...homeData,
      kpis: { ...homeData.kpis, includeSavings: next },
    });
    try {
      const res = await runGas<{
        includeSavings: boolean;
        projectedMonthEnd: number;
      }>("setIncludeSavings", next);
      setHomeData((curr) =>
        curr
          ? {
              ...curr,
              kpis: {
                ...curr.kpis,
                includeSavings: res.includeSavings,
                projectedMonthEnd: res.projectedMonthEnd,
              },
            }
          : curr,
      );
      showToast(
        res.includeSavings
          ? "Savings included in projection"
          : "Savings excluded from projection",
      );
    } catch (err) {
      setHomeData(prev);
      showToast(
        err instanceof Error ? err.message : "Failed to update setting",
        true,
      );
    }
  };

  const handleToggleHideAmounts = async (next: boolean) => {
    const prev = hideAmountsRef.current;
    const toggleVersion = ++hideAmountsVersionRef.current;
    applyHideAmountsState(next);
    try {
      const res = await runGas<{ hideAmounts: boolean }>("setHideAmounts", next);
      if (hideAmountsVersionRef.current === toggleVersion) {
        const hidden = Boolean(res.hideAmounts);
        applyHideAmountsState(hidden);
        showToast(hidden ? "Amounts hidden" : "Amounts shown");
      }
    } catch (err) {
      if (hideAmountsVersionRef.current === toggleVersion) {
        applyHideAmountsState(prev);
      }
      showToast(
        err instanceof Error ? err.message : "Failed to update setting",
        true,
      );
    }
  };

  const handleToggleDarkMode = async (next: boolean) => {
    const prev = darkModeRef.current;
    const toggleVersion = ++darkModeVersionRef.current;
    applyDarkModeState(next);
    try {
      const res = await runGas<{ darkMode: boolean }>("setDarkMode", next);
      if (darkModeVersionRef.current === toggleVersion) {
        const dark = Boolean(res.darkMode);
        applyDarkModeState(dark);
        showToast(dark ? "Dark mode enabled" : "Light mode enabled");
      }
    } catch (err) {
      if (darkModeVersionRef.current === toggleVersion) {
        applyDarkModeState(prev);
      }
      showToast(
        err instanceof Error ? err.message : "Failed to update theme",
        true,
      );
    }
  };

  const handleMarkPaid = async (row: number) => {
    const loadingToastId = showLoadingToast("Marking as completed...");
    setSaving(true);
    try {
      await runGas("markTransactionPaid", row);
      await loadHome(true);
      const curr = routeRef.current;
      navigateTo(
        {
          view: "home",
          subView:
            curr.view === "form"
              ? curr.returnTo
              : curr.view === "home"
                ? curr.subView
                : "home",
        },
        { restoreScroll: curr.view === "form" },
      );
      dismissToast(loadingToastId);
      showToast("Marked as Completed");
    } catch (err) {
      dismissToast(loadingToastId);
      showToast(
        err instanceof Error ? err.message : "Failed to mark as completed",
        true,
      );
    } finally {
      dismissToast(loadingToastId);
      setSaving(false);
    }
  };

  const handleSaveEntry = async (
    payload: ExpenseEntryPayload,
    addAnother: boolean,
  ): Promise<boolean> => {
    const isUpdate = Boolean(payload.row);
    const label = payload.description?.trim();
    const shortLabel =
      label && label.length > 36 ? `${label.slice(0, 35)}…` : label;
    const subject = shortLabel ? `"${shortLabel}"` : "Entry";
    const loadingToastId = showLoadingToast(
      isUpdate ? `Updating ${subject}...` : `Adding ${subject}...`,
    );
    setSaving(true);
    let saved = false;
    try {
      if (isUpdate) {
        await runGas("updateExpenseEntry", payload);
      } else {
        await runGas("addExpenseEntry", payload);
      }
      saved = true;
      if (!addAnother) {
        const curr = routeRef.current;
        navigateTo(
          {
            view: "home",
            subView: curr.view === "form" ? curr.returnTo : "home",
          },
          { restoreScroll: true },
        );
      }
      setSaving(false);
      await Promise.all([loadHome(true), loadBootstrap(true)]);
      dismissToast(loadingToastId);
      showToast(isUpdate ? `${subject} updated` : `${subject} saved`);
      return true;
    } catch (err) {
      dismissToast(loadingToastId);
      showToast(
        err instanceof Error ? err.message : "Failed to save entry",
        true,
      );
      return false;
    } finally {
      dismissToast(loadingToastId);
      if (!saved) {
        setSaving(false);
      }
    }
  };

  const handleDeleteEntry = async (row: number) => {
    const loadingToastId = showLoadingToast("Deleting entry...");
    setSaving(true);
    try {
      await runGas("deleteExpenseEntry", row);
      const curr = routeRef.current;
      navigateTo(
        {
          view: "home",
          subView: curr.view === "form" ? curr.returnTo : "home",
        },
        { restoreScroll: true },
      );
      await Promise.all([loadHome(true), loadBootstrap(true)]);
      dismissToast(loadingToastId);
      showToast("Entry deleted");
    } catch (err) {
      dismissToast(loadingToastId);
      showToast(
        err instanceof Error ? err.message : "Failed to delete entry",
        true,
      );
    } finally {
      dismissToast(loadingToastId);
      setSaving(false);
    }
  };

  const handleSaveSource = async (payload: {
    id?: string;
    name: string;
    currentBalance: number;
    type: "Spendable" | "Savings";
    logDiff?: {
      amount: number;
      type: "Income" | "Expense";
      reason: string;
    };
  }) => {
    const returnTo =
      route.view === "source-detail" ? route.returnTo : "all-sources";
    const loadingToastId = showLoadingToast(
      payload.id ? "Saving source..." : "Adding source...",
    );
    setSaving(true);
    try {
      await runGas("upsertSource", payload);
      navigateTo({ view: "home", subView: returnTo }, { restoreScroll: true });
      await Promise.all([loadHome(true), loadBootstrap(true)]);
      dismissToast(loadingToastId);
      showToast(
        payload.logDiff
          ? `Source saved & ${payload.logDiff.reason.toLowerCase()} recorded`
          : "Source saved",
      );
    } catch (err) {
      dismissToast(loadingToastId);
      showToast(
        err instanceof Error ? err.message : "Failed to save source",
        true,
      );
    } finally {
      dismissToast(loadingToastId);
      setSaving(false);
    }
  };

  const handleDeleteSource = async (idOrName: string) => {
    const returnTo =
      route.view === "source-detail" ? route.returnTo : "all-sources";
    const loadingToastId = showLoadingToast("Deleting source...");
    setSaving(true);
    try {
      await runGas("deleteSource", idOrName);
      navigateTo({ view: "home", subView: returnTo }, { restoreScroll: true });
      await Promise.all([loadHome(true), loadBootstrap(true)]);
      dismissToast(loadingToastId);
      showToast("Source deleted");
    } catch (err) {
      dismissToast(loadingToastId);
      showToast(
        err instanceof Error ? err.message : "Failed to delete source",
        true,
      );
    } finally {
      dismissToast(loadingToastId);
      setSaving(false);
    }
  };

  const handleSaveBudgets = async (payload: {
    month: string;
    totalLimit: number;
    needsLimit: number;
    wantsLimit: number;
    categoryLimits: Record<string, number>;
  }) => {
    const res = await runGas<{ ok: boolean; budgets: BudgetRule[] }>(
      "saveBudgets",
      payload,
    );
    setHomeData((curr) => {
      if (!curr) return curr;
      const updated = { ...curr, budgets: res.budgets };
      writeCache(CACHE_KEY_HOME, updated);
      return updated;
    });
  };

  const handleSaveBucketColors = async (
    needsColor: string,
    wantsColor: string,
  ) => {
    await runGas("setCategoryStyle", "__bucket_needs__", "", needsColor);
    const res = await runGas<{
      ok: boolean;
      categoryStyles?: Record<string, { icon: string; color: string; bucket?: "needs" | "wants" }>;
    }>("setCategoryStyle", "__bucket_wants__", "", wantsColor);
    setHomeData((curr) => {
      if (!curr) return curr;
      const nextStyles = res.categoryStyles ?? {
        ...(curr.categoryStyles ?? {}),
        __bucket_needs__: { icon: "", color: needsColor },
        __bucket_wants__: { icon: "", color: wantsColor },
      };
      const updated = { ...curr, categoryStyles: nextStyles };
      writeCache(CACHE_KEY_HOME, updated);
      return updated;
    });
  };

  const handleUpdateCategoryBucket = async (
    category: string,
    bucket: BudgetBucket,
  ) => {
    const existingStyle = resolveCategoryStyle(category, homeData?.categoryStyles);
    const res = await runGas<{
      ok: boolean;
      categoryStyles?: HomeDashboardData["categoryStyles"];
    }>("setCategoryStyle", category, existingStyle.icon, existingStyle.color, bucket);
    setHomeData((curr) => {
      if (!curr) return curr;
      const nextStyles = res.categoryStyles ?? {
        ...(curr.categoryStyles ?? {}),
        [category.trim().toLowerCase()]: {
          icon: existingStyle.icon,
          color: existingStyle.color,
          bucket,
        },
      };
      const updated = { ...curr, categoryStyles: nextStyles };
      writeCache(CACHE_KEY_HOME, updated);
      return updated;
    });
  };

  const handleAddCategory = async (
    name: string,
    icon: string,
    color: string,
    bucket: BudgetBucket,
  ) => {
    await runGas("addCategory", name, icon, color, bucket);
    await loadHome(true);
  };

  const handleUpdateCategory = async (
    oldName: string,
    newName: string,
    icon: string,
    color: string,
    bucket: BudgetBucket,
  ) => {
    if (oldName.toLowerCase() === newName.toLowerCase() && oldName === newName) {
      await runGas("setCategoryStyle", oldName, icon, color, bucket);
    } else {
      await runGas("renameCategory", oldName, newName, icon, color, bucket);
    }
    await loadHome(true);
  };

  const handleDeleteCategory = async (name: string) => {
    await runGas("deleteCategory", name);
    if (selectedMetricCatId === name.toLowerCase()) {
      setSelectedMetricCatId(null);
    }
    await loadHome(true);
  };

  const managedCategories = useMemo<ManagedCategoryItem[]>(() => {
    const counts = new Map<string, { name: string; count: number }>();
    for (const tx of homeData?.transactions ?? []) {
      const name = tx.category?.trim();
      if (!name) continue;
      const id = name.toLowerCase();
      const prev = counts.get(id);
      if (prev) {
        prev.count += 1;
      } else {
        counts.set(id, { name, count: 1 });
      }
    }
    for (const c of bootstrap?.categories ?? []) {
      const trimmed = c.trim();
      const id = trimmed.toLowerCase();
      if (trimmed && !counts.has(id)) {
        counts.set(id, { name: trimmed, count: 0 });
      }
    }
    return Array.from(counts.entries())
      .map(([id, info]) => ({ id, name: info.name, count: info.count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
  }, [homeData?.transactions, bootstrap?.categories]);

  const budgetLimitsMeta = useMemo(() => {
    const transactions = homeData?.transactions ?? [];
    const todayIso = homeData?.todayIso ?? "";
    const summary = computeBudgetSummary(
      transactions,
      homeData?.budgets,
      todayIso,
      selectedBudgetMonth,
      homeData?.monthLabel,
      homeData?.categoryStyles,
      homeData?.recurringRules,
    );
    const seen = new Map<string, string>();
    for (const c of bootstrap?.categories ?? []) {
      const trimmed = c.trim();
      if (trimmed && trimmed.toLowerCase() !== "salary / income") {
        seen.set(trimmed.toLowerCase(), trimmed);
      }
    }
    for (const c of summary.categories) {
      if (!seen.has(c.id)) seen.set(c.id, c.name);
    }
    return {
      monthKey: summary.monthKey,
      monthLabel: summary.monthLabel,
      categories: Array.from(seen.values()),
    };
  }, [
    homeData?.transactions,
    homeData?.budgets,
    homeData?.recurringRules,
    homeData?.todayIso,
    homeData?.monthLabel,
    homeData?.categoryStyles,
    selectedBudgetMonth,
    bootstrap?.categories,
  ]);

  return (
    <AppToastProvider>
      {route.view === "home" && (
        <HomeView
          data={homeData}
          loading={loading}
          subView={route.subView}
          onSubViewChange={(subView) =>
            navigateTo(
              { view: "home", subView },
              { restoreScroll: subView === "home" },
            )
          }
          searchOpen={searchOpen}
          onSearchOpenChange={setSearchOpen}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          selectedMetricMonth={selectedMetricMonth}
          onSelectedMetricMonthChange={setSelectedMetricMonth}
          selectedMetricCatId={selectedMetricCatId}
          onSelectedMetricCatIdChange={setSelectedMetricCatId}
          selectedBudgetMonth={selectedBudgetMonth}
          onSelectedBudgetMonthChange={setSelectedBudgetMonth}
          selectedBudgetCatId={selectedBudgetCatId}
          onSelectedBudgetCatIdChange={setSelectedBudgetCatId}
          spendingRange={spendingRange}
          onSpendingRangeChange={setSpendingRange}
          selectedSpendingBucketId={selectedSpendingBucketId}
          onSelectedSpendingBucketIdChange={setSelectedSpendingBucketId}
          onRefresh={() => loadHome(true)}
          hideAmounts={hideAmounts}
          onToggleHideAmounts={handleToggleHideAmounts}
          darkMode={darkMode}
          onToggleDarkMode={handleToggleDarkMode}
          onToggleIncludeSavings={handleToggleIncludeSavings}
          onMarkPaid={handleMarkPaid}
          onNewEntry={() =>
            navigateTo({ view: "form", editingTx: null, returnTo: route.subView })
          }
          onAddPlannedItem={(category) =>
            navigateTo({
              view: "form",
              editingTx: null,
              prefill: { category, status: "Pending", type: "Expense" },
              returnTo: route.subView,
            })
          }
          onOpenBudgetLimits={() =>
            navigateTo({ view: "budget-limits", returnTo: route.subView })
          }
          onOpenCategories={() =>
            navigateTo({
              view: "categories",
              returnTo: { view: "home", subView: route.subView },
            })
          }
          onEditTransaction={(tx) =>
            navigateTo({ view: "form", editingTx: tx, returnTo: route.subView })
          }
          onEditSource={(source) =>
            navigateTo({
              view: "source-detail",
              source,
              returnTo: route.subView,
            })
          }
        />
      )}

      {route.view === "budget-limits" && (
        <BudgetLimitsView
          monthKey={budgetLimitsMeta.monthKey}
          monthLabel={budgetLimitsMeta.monthLabel}
          categories={budgetLimitsMeta.categories}
          categoryStyles={homeData?.categoryStyles}
          budgets={homeData?.budgets}
          onBack={() =>
            navigateTo(
              { view: "home", subView: route.returnTo },
              { restoreScroll: true },
            )
          }
          onSave={handleSaveBudgets}
          onSaveBucketColors={handleSaveBucketColors}
          onUpdateCategoryBucket={handleUpdateCategoryBucket}
          onManageCategories={() =>
            navigateTo({
              view: "categories",
              returnTo: { view: "budget-limits", returnTo: route.returnTo },
            })
          }
        />
      )}

      {route.view === "categories" && (
        <CategoryManagerView
          categories={managedCategories}
          categoryStyles={homeData?.categoryStyles}
          onBack={() => navigateTo(route.returnTo, { restoreScroll: true })}
          onAddCategory={handleAddCategory}
          onUpdateCategory={handleUpdateCategory}
          onDeleteCategory={handleDeleteCategory}
        />
      )}

      {route.view === "form" && (
        <ExpenseFormView
          bootstrap={bootstrap}
          bootstrapLoading={!bootstrap && bootstrapLoading}
          editingTx={route.editingTx}
          recurringRules={homeData?.recurringRules}
          prefill={route.prefill}
          saving={saving}
          onBack={() =>
            navigateTo(
              { view: "home", subView: route.returnTo },
              { restoreScroll: true },
            )
          }
          onSubmit={handleSaveEntry}
          onDelete={handleDeleteEntry}
          onMarkPaid={handleMarkPaid}
        />
      )}

      {route.view === "source-detail" && (
        <SourceDetailView
          source={route.source}
          saving={saving}
          onBack={() =>
            navigateTo(
              { view: "home", subView: route.returnTo },
              { restoreScroll: true },
            )
          }
          onSave={handleSaveSource}
          onDelete={handleDeleteSource}
        />
      )}
    </AppToastProvider>
  );
}
export default App;
