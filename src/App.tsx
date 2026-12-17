import { useCallback, useEffect, useRef, useState } from "react";
import { ExpenseFormView } from "@/components/finance/ExpenseFormView";
import { HomeView, type HomeSubView } from "@/components/finance/HomeView";
import { SourceDetailView } from "@/components/finance/SourceDetailView";
import { runGas } from "@/lib/gas";
import type {
  AppBootstrapData,
  ExpenseEntryPayload,
  HomeDashboardData,
  SourceItem,
  Transaction,
} from "@/types/finance";

type RouteState =
  | { view: "home"; subView: HomeSubView }
  | { view: "form"; editingTx: Transaction | null; returnTo: HomeSubView }
  | { view: "source-detail"; source: SourceItem | null; returnTo: HomeSubView };

interface ToastState {
  message: string;
  isError: boolean;
}

const CACHE_KEY_HOME = "home_dashboard_v2";
const CACHE_KEY_BOOTSTRAP = "bootstrap_data_v2";
const STORAGE_KEY_HIDE_AMOUNTS = "ft_hide_amounts";

function readHideAmountsFallback(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY_HIDE_AMOUNTS) === "1";
  } catch {
    return false;
  }
}

function writeHideAmountsFallback(next: boolean) {
  try {
    localStorage.setItem(STORAGE_KEY_HIDE_AMOUNTS, next ? "1" : "0");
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

export function App({ initialRoute = "home" }: { initialRoute?: string }) {
  const [route, setRoute] = useState<RouteState>(() =>
    initialRoute === "form"
      ? { view: "form", editingTx: null, returnTo: "home" }
      : { view: "home", subView: "home" },
  );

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
    () => homeData?.hideAmounts ?? readHideAmountsFallback(),
  );
  const hideAmountsRef = useRef(hideAmounts);
  const hideAmountsVersionRef = useRef(0);
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((message: string, isError = false) => {
    setToast({ message, isError });
    window.setTimeout(() => {
      setToast((curr) => (curr?.message === message ? null : curr));
    }, 3200);
  }, []);

  const applyHideAmountsState = useCallback((value: boolean, syncHomeData = true) => {
    hideAmountsRef.current = value;
    setHideAmounts(value);
    writeHideAmountsFallback(value);
    if (!syncHomeData) return;
    setHomeData((curr) => {
      if (!curr) return curr;
      const updated = { ...curr, hideAmounts: value };
      writeCache(CACHE_KEY_HOME, updated);
      return updated;
    });
  }, []);

  const loadHome = useCallback(
    async (forceRefresh = false) => {
      setLoading(true);
      const hideVerAtStart = hideAmountsVersionRef.current;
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
            ...fresh,
            hideAmounts: hideAmountsRef.current,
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
    [applyHideAmountsState, showToast],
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
    [showToast],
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
        applyHideAmountsState(Boolean(res.hideAmounts));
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

  const handleMarkPaid = async (row: number) => {
    setSaving(true);
    try {
      await runGas("markTransactionPaid", row);
      showToast("Marked as Paid");
      await loadHome(true);
      setRoute((prev) => ({
        view: "home",
        subView:
          prev.view === "form"
            ? prev.returnTo
            : prev.view === "home"
              ? prev.subView
              : "home",
      }));
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to mark as paid",
        true,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveEntry = async (
    payload: ExpenseEntryPayload,
    addAnother: boolean,
  ): Promise<boolean> => {
    setSaving(true);
    try {
      if (payload.row) {
        await runGas("updateExpenseEntry", payload);
        showToast("Entry updated");
      } else {
        await runGas("addExpenseEntry", payload);
        showToast("Entry saved");
      }
      if (!addAnother) {
        setRoute((prev) => ({
          view: "home",
          subView: prev.view === "form" ? prev.returnTo : "home",
        }));
      }
      void Promise.all([loadHome(true), loadBootstrap(true)]);
      return true;
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save entry",
        true,
      );
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteEntry = async (row: number) => {
    setSaving(true);
    try {
      await runGas("deleteExpenseEntry", row);
      showToast("Entry deleted");
      setRoute((prev) => ({
        view: "home",
        subView: prev.view === "form" ? prev.returnTo : "home",
      }));
      void Promise.all([loadHome(true), loadBootstrap(true)]);
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete entry",
        true,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSaveSource = async (payload: {
    id?: string;
    name: string;
    currentBalance: number;
    type: "Spendable" | "Savings";
  }) => {
    const returnTo =
      route.view === "source-detail" ? route.returnTo : "all-sources";
    setSaving(true);
    try {
      await runGas("upsertSource", payload);
      showToast("Source saved");
      await Promise.all([loadHome(true), loadBootstrap(true)]);
      setRoute({ view: "home", subView: returnTo });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to save source",
        true,
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSource = async (idOrName: string) => {
    const returnTo =
      route.view === "source-detail" ? route.returnTo : "all-sources";
    setSaving(true);
    try {
      await runGas("deleteSource", idOrName);
      showToast("Source deleted");
      await Promise.all([loadHome(true), loadBootstrap(true)]);
      setRoute({ view: "home", subView: returnTo });
    } catch (err) {
      showToast(
        err instanceof Error ? err.message : "Failed to delete source",
        true,
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      {route.view === "home" && (
        <HomeView
          data={homeData}
          loading={loading}
          subView={route.subView}
          onSubViewChange={(subView) => setRoute({ view: "home", subView })}
          searchOpen={searchOpen}
          onSearchOpenChange={setSearchOpen}
          searchQuery={searchQuery}
          onSearchQueryChange={setSearchQuery}
          onRefresh={() => loadHome(true)}
          hideAmounts={hideAmounts}
          onToggleHideAmounts={handleToggleHideAmounts}
          onToggleIncludeSavings={handleToggleIncludeSavings}
          onMarkPaid={handleMarkPaid}
          onNewEntry={() =>
            setRoute({ view: "form", editingTx: null, returnTo: route.subView })
          }
          onEditTransaction={(tx) =>
            setRoute({ view: "form", editingTx: tx, returnTo: route.subView })
          }
          onEditSource={(source) =>
            setRoute({
              view: "source-detail",
              source,
              returnTo: route.subView,
            })
          }
        />
      )}

      {route.view === "form" && (
        <ExpenseFormView
          bootstrap={bootstrap}
          bootstrapLoading={!bootstrap && bootstrapLoading}
          editingTx={route.editingTx}
          saving={saving}
          onBack={() => setRoute({ view: "home", subView: route.returnTo })}
          onSubmit={handleSaveEntry}
          onDelete={handleDeleteEntry}
          onMarkPaid={handleMarkPaid}
        />
      )}

      {route.view === "source-detail" && (
        <SourceDetailView
          source={route.source}
          saving={saving}
          onBack={() => setRoute({ view: "home", subView: route.returnTo })}
          onSave={handleSaveSource}
          onDelete={handleDeleteSource}
        />
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-24 left-1/2 z-50 -translate-x-1/2 rounded-full px-4 py-2 text-xs font-semibold text-white ${
            toast.isError ? "bg-destructive" : "bg-foreground"
          }`}
        >
          {toast.message}
        </div>
      )}
    </>
  );
}
export default App;
