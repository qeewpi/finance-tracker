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
import type { SpendingRange } from "@/components/finance/MetricsView";
import { SourceDetailView } from "@/components/finance/SourceDetailView";
import {
  AppToastProvider,
  dismissToast,
  showLoadingToast,
  showToast,
} from "@/components/ui/toast";
import {
  applyBudgetUpdate,
  applyStyleUpdates,
  buildOptimisticTransaction,
  recomputeHomeData,
  sortTransactions,
  syncBootstrapFromHome,
  transactionBalanceDelta,
} from "@/lib/optimistic";
import { runGas } from "@/lib/gas";
import type {
  AppBootstrapData,
  BudgetBucket,
  BudgetRule,
  BudgetSavePayload,
  CategoryStylesMap,
  ExpenseEntryPayload,
  HomeDashboardData,
  InitialAppData,
  RecurringRule,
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

const CACHE_KEY_HOME = "ft_cache_home_v3";
const CACHE_KEY_BOOTSTRAP = "ft_cache_bootstrap_v3";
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
    // Ignore storage errors (e.g. iOS standalone restrictions)
  }
}

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // ignore storage quota / privacy errors
  }
}

let cachedInjectedInitial_: Partial<InitialAppData> | null | undefined = undefined;
function readServerInjectedInitial(): Partial<InitialAppData> | null {
  if (cachedInjectedInitial_ !== undefined) return cachedInjectedInitial_;
  try {
    const el = document.getElementById("__ft_initial_data__");
    if (!el || !el.textContent) {
      cachedInjectedInitial_ = null;
      return null;
    }
    const parsed = JSON.parse(el.textContent) as Partial<InitialAppData>;
    if (parsed && parsed.home) {
      writeCache(CACHE_KEY_HOME, parsed.home);
    }
    if (parsed && parsed.bootstrap) {
      writeCache(CACHE_KEY_BOOTSTRAP, parsed.bootstrap);
    }
    cachedInjectedInitial_ = parsed;
    return parsed;
  } catch {
    cachedInjectedInitial_ = null;
    return null;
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

  const [homeData, setHomeData] = useState<HomeDashboardData | null>(() => {
    const injected = readServerInjectedInitial();
    return injected?.home ?? readCache<HomeDashboardData>(CACHE_KEY_HOME);
  });
  const [bootstrap, setBootstrap] = useState<AppBootstrapData | null>(() => {
    const injected = readServerInjectedInitial();
    return injected?.bootstrap ?? readCache<AppBootstrapData>(CACHE_KEY_BOOTSTRAP);
  });
  const homeDataRef = useRef<HomeDashboardData | null>(homeData);
  const bootstrapRef = useRef<AppBootstrapData | null>(bootstrap);
  homeDataRef.current = homeData;
  bootstrapRef.current = bootstrap;

  const [loading, setLoading] = useState(() => !homeData);
  const [bootstrapLoading, setBootstrapLoading] = useState(() => !bootstrap);
  const [saving] = useState(false);
  const mutationVersionRef = useRef(0);
  const pendingCountRef = useRef(0);
  const tempIdCounterRef = useRef(0);
  const tempRowMapRef = useRef<Map<number, number>>(new Map());
  const queueRef = useRef<Promise<void>>(Promise.resolve());

  useEffect(() => {
    const handleBeforeUnload = (e: BeforeUnloadEvent) => {
      if (pendingCountRef.current > 0) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, []);

  const commitHome = useCallback((next: HomeDashboardData | null) => {
    homeDataRef.current = next;
    setHomeData(next);
    if (next) writeCache(CACHE_KEY_HOME, next);
  }, []);

  const commitBootstrap = useCallback((next: AppBootstrapData | null) => {
    bootstrapRef.current = next;
    setBootstrap(next);
    if (next) writeCache(CACHE_KEY_BOOTSTRAP, next);
  }, []);

  const resolveSheetRow = useCallback((row: number): number => {
    let resolved = row;
    const seen = new Set<number>();
    while (resolved < 0 && tempRowMapRef.current.has(resolved) && !seen.has(resolved)) {
      seen.add(resolved);
      resolved = tempRowMapRef.current.get(resolved)!;
    }
    return resolved;
  }, []);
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
      homeDataRef.current = updated;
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
      homeDataRef.current = updated;
      writeCache(CACHE_KEY_HOME, updated);
      return updated;
    });
  }, []);

  const applyFetchedInitialData = useCallback(
    (
      freshHome: HomeDashboardData,
      freshBootstrap: AppBootstrapData,
      hideVerAtStart: number,
      darkVerAtStart: number,
      mutVerAtStart: number,
    ) => {
      if (mutVerAtStart !== mutationVersionRef.current) return;
      let resolvedFresh = freshHome;
      if (hideVerAtStart === hideAmountsVersionRef.current) {
        if (typeof freshHome.hideAmounts === "boolean") {
          applyHideAmountsState(freshHome.hideAmounts, false);
        }
      } else {
        resolvedFresh = {
          ...resolvedFresh,
          hideAmounts: hideAmountsRef.current,
        };
      }
      if (darkVerAtStart === darkModeVersionRef.current) {
        if (typeof freshHome.darkMode === "boolean") {
          applyDarkModeState(freshHome.darkMode, false);
        }
      } else {
        resolvedFresh = {
          ...resolvedFresh,
          darkMode: darkModeRef.current,
        };
      }
      commitHome(resolvedFresh);
      commitBootstrap(freshBootstrap);
    },
    [applyHideAmountsState, applyDarkModeState, commitHome, commitBootstrap],
  );

  const loadInitialData = useCallback(
    async (forceRefresh = false, silent = false) => {
      if (!silent) {
        setLoading(true);
        setBootstrapLoading(true);
      }
      const hideVerAtStart = hideAmountsVersionRef.current;
      const darkVerAtStart = darkModeVersionRef.current;
      const mutVerAtStart = mutationVersionRef.current;
      try {
        let initial: InitialAppData;
        try {
          initial = await runGas<InitialAppData>("getInitialAppData", forceRefresh);
        } catch (err) {
          const msg = err instanceof Error ? err.message : String(err);
          if (msg.includes("not found")) {
            const [freshHome, freshBootstrap] = await Promise.all([
              runGas<HomeDashboardData>("getHomeDashboardData", forceRefresh),
              runGas<AppBootstrapData>("getAppBootstrapData", forceRefresh),
            ]);
            initial = { home: freshHome, bootstrap: freshBootstrap };
          } else {
            throw err;
          }
        }
        applyFetchedInitialData(
          initial.home,
          initial.bootstrap,
          hideVerAtStart,
          darkVerAtStart,
          mutVerAtStart,
        );
      } catch (err) {
        if (!silent) {
          showToast(
            err instanceof Error ? err.message : "Failed to load expenses",
            true,
          );
        }
      } finally {
        setLoading(false);
        setBootstrapLoading(false);
      }
    },
    [applyFetchedInitialData],
  );

  const initialLoadStartedRef = useRef(false);
  useEffect(() => {
    if (initialLoadStartedRef.current) return;
    initialLoadStartedRef.current = true;
    const injected = readServerInjectedInitial();
    const hasWarmData = Boolean(
      (injected?.home || homeDataRef.current) &&
        (injected?.bootstrap || bootstrapRef.current),
    );
    void loadInitialData(false, hasWarmData);
  }, [loadInitialData]);

  const enqueueMutation = useCallback(
    <T,>({
      loadingMessage,
      successMessage,
      errorMessage,
      applyOptimistic,
      runServer,
      reconcileServer,
    }: {
      loadingMessage: string;
      successMessage: string;
      errorMessage: string;
      applyOptimistic: () => {
        prevHome: HomeDashboardData | null;
        prevBootstrap: AppBootstrapData | null;
      };
      runServer: () => Promise<T>;
      reconcileServer?: (result: T) => void;
    }) => {
      const mutVer = ++mutationVersionRef.current;
      pendingCountRef.current += 1;
      const { prevHome, prevBootstrap } = applyOptimistic();
      const loadingToastId = showLoadingToast(loadingMessage);

      queueRef.current = queueRef.current.then(async () => {
        try {
          const result = await runServer();
          if (reconcileServer) reconcileServer(result);
          dismissToast(loadingToastId);
          showToast(successMessage);
        } catch (err) {
          dismissToast(loadingToastId);
          if (mutationVersionRef.current === mutVer) {
            commitHome(prevHome);
            commitBootstrap(prevBootstrap);
          } else {
            void loadInitialData(true, true);
          }
          showToast(
            err instanceof Error ? err.message : errorMessage,
            true,
          );
        } finally {
          dismissToast(loadingToastId);
          pendingCountRef.current = Math.max(0, pendingCountRef.current - 1);
        }
      });
    },
    [commitHome, commitBootstrap, loadInitialData],
  );

  const handleToggleIncludeSavings = async (next: boolean) => {
    const currHome = homeDataRef.current;
    if (!currHome) return;
    const prev = currHome;
    const mutVer = ++mutationVersionRef.current;
    const optimistic = recomputeHomeData({
      ...currHome,
      kpis: { ...currHome.kpis, includeSavings: next },
    });
    commitHome(optimistic);
    try {
      const res = await runGas<{
        includeSavings: boolean;
        projectedMonthEnd?: number;
      }>("setIncludeSavings", next);
      if (mutationVersionRef.current === mutVer) {
        const current = homeDataRef.current;
        if (current) {
          const updated = {
            ...current,
            kpis: {
              ...current.kpis,
              includeSavings: res.includeSavings,
              projectedMonthEnd:
                typeof res.projectedMonthEnd === "number"
                  ? res.projectedMonthEnd
                  : current.kpis.projectedMonthEnd,
            },
          };
          commitHome(updated);
        }
      }
      showToast(
        res.includeSavings
          ? "Savings included in projection"
          : "Savings excluded from projection",
      );
    } catch (err) {
      if (mutationVersionRef.current === mutVer) {
        commitHome(prev);
      }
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

  const handleMarkPaid = (row: number) => {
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

    enqueueMutation<{ success: boolean; row: number; activityAt?: number }>({
      loadingMessage: "Marking as completed...",
      successMessage: "Marked as Completed",
      errorMessage: "Failed to mark as completed",
      applyOptimistic: () => {
        const prevHome = homeDataRef.current;
        const prevBootstrap = bootstrapRef.current;
        if (prevHome) {
          const targetTx = prevHome.transactions.find((t) => t.row === row);
          const nowMs = Date.now();
          const nextTransactions = prevHome.transactions.map((t) =>
            t.row === row
              ? { ...t, status: "Completed", activityAt: nowMs, deadlineIso: "" }
              : t,
          );
          const delta = targetTx
            ? transactionBalanceDelta({ ...targetTx, status: "Completed" }) -
              transactionBalanceDelta(targetTx)
            : 0;
          const nextHome = recomputeHomeData(
            { ...prevHome, transactions: nextTransactions },
            targetTx && delta !== 0
              ? [{ account: targetTx.account, delta }]
              : undefined,
          );
          commitHome(nextHome);
        }
        return { prevHome, prevBootstrap };
      },
      runServer: () => runGas("markTransactionPaid", resolveSheetRow(row)),
      reconcileServer: (res) => {
        const currHome = homeDataRef.current;
        if (currHome && typeof res?.activityAt === "number") {
          const realRow = res.row ?? resolveSheetRow(row);
          const nextTransactions = currHome.transactions.map((t) =>
            t.row === row || t.row === realRow
              ? { ...t, status: "Completed", activityAt: res.activityAt!, deadlineIso: "" }
              : t,
          );
          commitHome(recomputeHomeData({ ...currHome, transactions: nextTransactions }));
        }
      },
    });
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
    const originalRow = payload.row;
    const tempRow = isUpdate ? originalRow! : -(++tempIdCounterRef.current);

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

    type SaveEntryResult = {
      success: boolean;
      row: number;
      transaction?: Transaction | null;
      reindexedTransactions?: Transaction[];
      recurringRule?: RecurringRule | null;
      recurringRules?: RecurringRule[];
    };

    enqueueMutation<SaveEntryResult>({
      loadingMessage: isUpdate ? `Updating ${subject}...` : `Adding ${subject}...`,
      successMessage: isUpdate ? `${subject} updated` : `${subject} saved`,
      errorMessage: "Failed to save entry",
      applyOptimistic: () => {
        const prevHome = homeDataRef.current;
        const prevBootstrap = bootstrapRef.current;
        if (prevHome) {
          const nowMs = Date.now();
          let nextTransactions: Transaction[];
          const fallbackDeltas: Array<{ account: string; delta: number }> = [];
          if (isUpdate) {
            const oldTx = prevHome.transactions.find((t) => t.row === originalRow);
            const activityAt =
              oldTx && oldTx.status === payload.status
                ? Number(oldTx.activityAt) || nowMs
                : nowMs;
            const optimisticTx = buildOptimisticTransaction(originalRow!, payload, activityAt);
            if (oldTx) {
              const oldDelta = transactionBalanceDelta(oldTx);
              const newDelta = transactionBalanceDelta(optimisticTx);
              if (oldTx.account === optimisticTx.account) {
                if (newDelta - oldDelta !== 0) {
                  fallbackDeltas.push({ account: oldTx.account, delta: newDelta - oldDelta });
                }
              } else {
                if (oldDelta !== 0) fallbackDeltas.push({ account: oldTx.account, delta: -oldDelta });
                if (newDelta !== 0) fallbackDeltas.push({ account: optimisticTx.account, delta: newDelta });
              }
            }
            nextTransactions = sortTransactions(
              prevHome.transactions.map((t) => (t.row === originalRow ? optimisticTx : t)),
            );
          } else {
            const optimisticTx = buildOptimisticTransaction(tempRow, payload, nowMs);
            const newDelta = transactionBalanceDelta(optimisticTx);
            if (newDelta !== 0) {
              fallbackDeltas.push({ account: optimisticTx.account, delta: newDelta });
            }
            nextTransactions = sortTransactions([...prevHome.transactions, optimisticTx]);
          }
          const nextHome = recomputeHomeData(
            { ...prevHome, transactions: nextTransactions },
            fallbackDeltas,
          );
          commitHome(nextHome);
          commitBootstrap(syncBootstrapFromHome(prevBootstrap, nextHome));
        }
        return { prevHome, prevBootstrap };
      },
      runServer: () => {
        if (isUpdate) {
          return runGas<SaveEntryResult>("updateExpenseEntry", {
            ...payload,
            row: resolveSheetRow(originalRow!),
          });
        }
        return runGas<SaveEntryResult>("addExpenseEntry", payload);
      },
      reconcileServer: (res) => {
        if (!isUpdate && typeof res?.row === "number") {
          tempRowMapRef.current.set(tempRow, res.row);
        }
        const currHome = homeDataRef.current;
        if (!currHome) return;
        let nextTransactions = currHome.transactions;
        if (Array.isArray(res?.reindexedTransactions)) {
          nextTransactions = res.reindexedTransactions;
        } else if (res?.transaction) {
          const targetMatchRow = isUpdate ? resolveSheetRow(originalRow!) : tempRow;
          const replaced = currHome.transactions.map((t) =>
            t.row === targetMatchRow || t.row === res.transaction!.row
              ? res.transaction!
              : t,
          );
          const found = replaced.some((t) => t.row === res.transaction!.row);
          nextTransactions = sortTransactions(
            found ? replaced : [...replaced, res.transaction],
          );
        }
        let nextRules = currHome.recurringRules;
        if (Array.isArray(res?.recurringRules)) {
          nextRules = res.recurringRules;
        } else if (res?.recurringRule) {
          nextRules = [...(currHome.recurringRules ?? []), res.recurringRule];
        }
        const updatedHome = recomputeHomeData({
          ...currHome,
          transactions: nextTransactions,
          recurringRules: nextRules,
        });
        commitHome(updatedHome);
        commitBootstrap(syncBootstrapFromHome(bootstrapRef.current, updatedHome));
      },
    });
    return true;
  };

  const handleDeleteEntry = (row: number) => {
    const curr = routeRef.current;
    navigateTo(
      {
        view: "home",
        subView: curr.view === "form" ? curr.returnTo : "home",
      },
      { restoreScroll: true },
    );

    enqueueMutation<{ success: boolean; row: number }>({
      loadingMessage: "Deleting entry...",
      successMessage: "Entry deleted",
      errorMessage: "Failed to delete entry",
      applyOptimistic: () => {
        const prevHome = homeDataRef.current;
        const prevBootstrap = bootstrapRef.current;
        if (prevHome) {
          const targetTx = prevHome.transactions.find((t) => t.row === row);
          const delta = targetTx ? -transactionBalanceDelta(targetTx) : 0;
          const nextTransactions = prevHome.transactions
            .filter((t) => t.row !== row)
            .map((t) => (row > 0 && t.row > row ? { ...t, row: t.row - 1 } : t));
          const nextHome = recomputeHomeData(
            { ...prevHome, transactions: nextTransactions },
            targetTx && delta !== 0 ? [{ account: targetTx.account, delta }] : undefined,
          );
          commitHome(nextHome);
          commitBootstrap(syncBootstrapFromHome(prevBootstrap, nextHome));
        }
        return { prevHome, prevBootstrap };
      },
      runServer: () => runGas("deleteExpenseEntry", resolveSheetRow(row)),
    });
  };

  const handleSaveSource = (payload: {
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
    navigateTo({ view: "home", subView: returnTo }, { restoreScroll: true });

    const targetId =
      payload.id || `src_${payload.name.toLowerCase().replace(/[^a-z0-9]+/g, "_")}`;

    type UpsertSourceResult = {
      ok?: boolean;
      source?: SourceItem;
      loggedTx?: Transaction | null;
      reindexedTransactions?: Transaction[] | null;
    };

    enqueueMutation<UpsertSourceResult>({
      loadingMessage: payload.id ? "Saving source..." : "Adding source...",
      successMessage: payload.logDiff
        ? `Source saved & ${payload.logDiff.reason.toLowerCase()} recorded`
        : "Source saved",
      errorMessage: "Failed to save source",
      applyOptimistic: () => {
        const prevHome = homeDataRef.current;
        const prevBootstrap = bootstrapRef.current;
        if (prevHome) {
          const nowMs = Date.now();
          const optimisticSource: SourceItem = {
            id: targetId,
            name: payload.name,
            baseBalance: payload.currentBalance,
            currentBalance: payload.currentBalance,
            type: payload.type,
            balanceAsOf: nowMs,
          };
          const exists = prevHome.sources.some((s) => s.id === targetId);
          const nextSources = exists
            ? prevHome.sources.map((s) => (s.id === targetId ? optimisticSource : s))
            : [...prevHome.sources, optimisticSource];

          let nextTransactions = prevHome.transactions;
          if (payload.logDiff && payload.logDiff.amount >= 0.005) {
            const tempRow = -(++tempIdCounterRef.current);
            const todayIso = prevHome.todayIso || new Date().toISOString().slice(0, 10);
            const entryType = payload.logDiff.type;
            const optimisticTx = buildOptimisticTransaction(
              tempRow,
              {
                date: todayIso,
                time: "",
                description: `${payload.name} ${payload.logDiff.reason}`,
                account: payload.name,
                category:
                  entryType === "Income"
                    ? payload.logDiff.reason === "Interest"
                      ? "Salary / Income"
                      : "Other Income"
                    : "Adjustment",
                storePlatform: payload.name,
                type: entryType,
                status: "Completed",
                amount: payload.logDiff.amount,
                notes: `Logged while reconciling ${payload.name} balance`,
              },
              nowMs - 1000,
            );
            nextTransactions = sortTransactions([...prevHome.transactions, optimisticTx]);
          }

          const nextHome = recomputeHomeData({
            ...prevHome,
            sources: nextSources,
            transactions: nextTransactions,
          });
          commitHome(nextHome);
          commitBootstrap(syncBootstrapFromHome(prevBootstrap, nextHome));
        }
        return { prevHome, prevBootstrap };
      },
      runServer: () => runGas<UpsertSourceResult>("upsertSource", payload),
      reconcileServer: (res) => {
        const currHome = homeDataRef.current;
        if (!currHome || !res?.source) return;
        const exists = currHome.sources.some((s) => s.id === res.source!.id);
        const nextSources = exists
          ? currHome.sources.map((s) => (s.id === res.source!.id ? res.source! : s))
          : [...currHome.sources, res.source!];
        let nextTransactions = currHome.transactions;
        if (Array.isArray(res.reindexedTransactions)) {
          nextTransactions = res.reindexedTransactions;
        } else if (res.loggedTx) {
          const withoutTemp = currHome.transactions.filter(
            (t) => !(t.row < 0 && t.description === res.loggedTx!.description),
          );
          nextTransactions = sortTransactions([...withoutTemp, res.loggedTx]);
        }
        const updatedHome = recomputeHomeData({
          ...currHome,
          sources: nextSources,
          transactions: nextTransactions,
        });
        commitHome(updatedHome);
        commitBootstrap(syncBootstrapFromHome(bootstrapRef.current, updatedHome));
      },
    });
  };

  const handleDeleteSource = (idOrName: string) => {
    const returnTo =
      route.view === "source-detail" ? route.returnTo : "all-sources";
    navigateTo({ view: "home", subView: returnTo }, { restoreScroll: true });

    const key = idOrName.trim().toLowerCase();
    enqueueMutation<{ ok?: boolean; id?: string; name?: string }>({
      loadingMessage: "Deleting source...",
      successMessage: "Source deleted",
      errorMessage: "Failed to delete source",
      applyOptimistic: () => {
        const prevHome = homeDataRef.current;
        const prevBootstrap = bootstrapRef.current;
        if (prevHome) {
          const nextSources = prevHome.sources.filter(
            (s) => s.id.toLowerCase() !== key && s.name.toLowerCase() !== key,
          );
          const nextHome = recomputeHomeData({ ...prevHome, sources: nextSources });
          commitHome(nextHome);
          commitBootstrap(syncBootstrapFromHome(prevBootstrap, nextHome));
        }
        return { prevHome, prevBootstrap };
      },
      runServer: () => runGas("deleteSource", idOrName),
    });
  };

  const handleSaveBudgets = async (
    payload: BudgetSavePayload,
    messages?: { loading: string; success: string },
  ) => {
    enqueueMutation<{
      ok: boolean;
      budgets: BudgetRule[];
      categoryStyles?: CategoryStylesMap;
    }>({
      loadingMessage: messages?.loading ?? "Saving limit...",
      successMessage: messages?.success ?? "Limit saved",
      errorMessage: "Failed to save limit",
      applyOptimistic: () => {
        const prevHome = homeDataRef.current;
        const prevBootstrap = bootstrapRef.current;
        if (prevHome) {
          const nextBudgets = applyBudgetUpdate(prevHome.budgets, payload);
          const nextStyles = payload.styleUpdates
            ? applyStyleUpdates(prevHome.categoryStyles, payload.styleUpdates)
            : prevHome.categoryStyles;
          commitHome({
            ...prevHome,
            budgets: nextBudgets,
            categoryStyles: nextStyles,
          });
        }
        return { prevHome, prevBootstrap };
      },
      runServer: () => runGas("saveBudgets", payload),
      reconcileServer: (res) => {
        const currHome = homeDataRef.current;
        if (!currHome) return;
        commitHome({
          ...currHome,
          budgets: res.budgets ?? currHome.budgets,
          categoryStyles: res.categoryStyles ?? currHome.categoryStyles,
        });
      },
    });
  };

  const handleAddCategory = async (
    name: string,
    icon: string,
    color: string,
    bucket: BudgetBucket,
  ) => {
    enqueueMutation<{
      ok: boolean;
      categories?: string[];
      categoryStyles?: CategoryStylesMap;
    }>({
      loadingMessage: "Adding category...",
      successMessage: "Category added",
      errorMessage: "Failed to add category",
      applyOptimistic: () => {
        const prevHome = homeDataRef.current;
        const prevBootstrap = bootstrapRef.current;
        if (prevHome) {
          const nextStyles = applyStyleUpdates(prevHome.categoryStyles, {
            [name]: { icon, color, bucket },
          });
          commitHome({ ...prevHome, categoryStyles: nextStyles });
          commitBootstrap(syncBootstrapFromHome(prevBootstrap, prevHome, [name]));
        }
        return { prevHome, prevBootstrap };
      },
      runServer: () => runGas("addCategory", name, icon, color, bucket),
      reconcileServer: (res) => {
        const currHome = homeDataRef.current;
        if (currHome && res?.categoryStyles) {
          commitHome({ ...currHome, categoryStyles: res.categoryStyles });
        }
      },
    });
  };

  const handleUpdateCategory = async (
    oldName: string,
    newName: string,
    icon: string,
    color: string,
    bucket: BudgetBucket,
  ) => {
    const isRename = oldName !== newName;
    const fromKey = oldName.trim().toLowerCase();
    const toKey = newName.trim().toLowerCase();

    enqueueMutation<{
      ok: boolean;
      categoryStyles?: CategoryStylesMap;
    }>({
      loadingMessage: "Saving category...",
      successMessage: "Category saved",
      errorMessage: "Failed to save category",
      applyOptimistic: () => {
        const prevHome = homeDataRef.current;
        const prevBootstrap = bootstrapRef.current;
        if (prevHome) {
          const nextTransactions =
            isRename && fromKey !== toKey
              ? prevHome.transactions.map((t) =>
                  (t.category || "").trim().toLowerCase() === fromKey
                    ? { ...t, category: newName }
                    : t,
                )
              : prevHome.transactions;
          const nextStylesBase: CategoryStylesMap = { ...(prevHome.categoryStyles ?? {}) };
          if (fromKey !== toKey) delete nextStylesBase[fromKey];
          const nextStyles = applyStyleUpdates(nextStylesBase, {
            [newName]: { icon, color, bucket },
          });
          const nextHome = {
            ...prevHome,
            transactions: nextTransactions,
            categoryStyles: nextStyles,
          };
          commitHome(nextHome);
          if (prevBootstrap && fromKey !== toKey) {
            const nextCats = Array.from(
              new Set(
                prevBootstrap.categories.map((c) =>
                  c.toLowerCase() === fromKey ? newName : c,
                ),
              ),
            );
            commitBootstrap({ ...prevBootstrap, categories: nextCats });
          }
        }
        return { prevHome, prevBootstrap };
      },
      runServer: () =>
        isRename
          ? runGas("renameCategory", oldName, newName, icon, color, bucket)
          : runGas("setCategoryStyle", oldName, icon, color, bucket),
      reconcileServer: (res) => {
        const currHome = homeDataRef.current;
        if (currHome && res?.categoryStyles) {
          commitHome({ ...currHome, categoryStyles: res.categoryStyles });
        }
      },
    });
  };

  const handleDeleteCategory = async (name: string) => {
    const targetKey = name.trim().toLowerCase();
    if (selectedMetricCatId === targetKey) {
      setSelectedMetricCatId(null);
    }

    enqueueMutation<{
      ok: boolean;
      categoryStyles?: CategoryStylesMap;
    }>({
      loadingMessage: "Deleting category...",
      successMessage: "Category deleted",
      errorMessage: "Failed to delete category",
      applyOptimistic: () => {
        const prevHome = homeDataRef.current;
        const prevBootstrap = bootstrapRef.current;
        if (prevHome) {
          const nextTransactions = prevHome.transactions.map((t) =>
            (t.category || "").trim().toLowerCase() === targetKey
              ? { ...t, category: "Uncategorized" }
              : t,
          );
          const nextStyles = { ...(prevHome.categoryStyles ?? {}) };
          delete nextStyles[targetKey];
          commitHome({
            ...prevHome,
            transactions: nextTransactions,
            categoryStyles: nextStyles,
          });
          if (prevBootstrap) {
            commitBootstrap({
              ...prevBootstrap,
              categories: prevBootstrap.categories.filter(
                (c) => c.toLowerCase() !== targetKey,
              ),
            });
          }
        }
        return { prevHome, prevBootstrap };
      },
      runServer: () => runGas("deleteCategory", name),
      reconcileServer: (res) => {
        const currHome = homeDataRef.current;
        if (currHome && res?.categoryStyles) {
          commitHome({ ...currHome, categoryStyles: res.categoryStyles });
        }
      },
    });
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
          onRefresh={() => loadInitialData(true)}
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
          sources={homeData?.sources ?? []}
          hideAmounts={hideAmounts}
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
