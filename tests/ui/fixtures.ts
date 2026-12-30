import type { Page } from "@playwright/test";
import type { AppBootstrapData, HomeDashboardData } from "../../src/types/finance";

export const MOCK_HOME_DATA: HomeDashboardData = {
  monthLabel: "December 2026",
  todayIso: "2026-12-26",
  hideAmounts: false,
  darkMode: false,
  kpis: {
    availableCash: 48250.75,
    savings: 125000,
    expected: 18500,
    unpaid: 4200,
    projectedMonthEnd: 62550.75,
    includeSavings: false,
  },
  balances: [],
  sources: [
    {
      id: "src-maribank",
      name: "MariBank",
      currentBalance: 24500.5,
      type: "Spendable",
    },
    {
      id: "src-gcash",
      name: "GCash",
      currentBalance: 14750.25,
      type: "Spendable",
    },
    {
      id: "src-cash",
      name: "Cash",
      currentBalance: 9000,
      type: "Spendable",
    },
    {
      id: "src-maya",
      name: "Maya Savings",
      currentBalance: 125000,
      type: "Savings",
    },
  ],
  categoryStyles: {
    "Food & Drinks": { icon: "utensils", color: "orange" },
    Groceries: { icon: "shopping-cart", color: "green" },
    "Transport & Delivery": { icon: "car", color: "blue" },
    "Bills & Utilities": { icon: "zap", color: "amber" },
    "Shopping & Tech": { icon: "shopping-bag", color: "purple" },
    "Leisure & Stays": { icon: "gamepad", color: "pink" },
    "Household Items": { icon: "home", color: "teal" },
    "Personal Care & Health": { icon: "heart", color: "red" },
    Cats: { icon: "cat", color: "indigo" },
    "Salary / Income": { icon: "wallet", color: "green" },
  },
  budgets: [
    { category: "__TOTAL__", limit: 15000, month: "" },
    { category: "__NEEDS__", limit: 9000, month: "" },
    { category: "__WANTS__", limit: 6000, month: "" },
    { category: "Household Items", limit: 2000, month: "" },
    { category: "Groceries", limit: 5000, month: "" },
    { category: "Food & Drinks", limit: 2500, month: "" },
    { category: "Bills & Utilities", limit: 3000, month: "" },
    { category: "Cats", limit: 1500, month: "" },
  ],
  transactions: [
    {
      row: 9,
      dateIso: "2026-12-26",
      dateLabel: "Dec 26",
      timeIso: "09:15",
      timeLabel: "9:15 AM",
      description: "Iced Americano & Croissant",
      account: "GCash",
      source: "GCash",
      category: "Food & Drinks",
      storePlatform: "Local Cafe",
      seller: "",
      type: "Expense",
      status: "Completed",
      amount: 345,
      cashBalance: 48250.75,
      notes: "",
      activityAt: "2026-12-26T09:15:00",
    },
    {
      row: 10,
      dateIso: "2026-12-25",
      dateLabel: "Dec 25",
      timeIso: "",
      timeLabel: "",
      description: "PLDT Fiber Monthly Plan",
      account: "MariBank",
      source: "MariBank",
      category: "Bills & Utilities",
      storePlatform: "PLDT",
      seller: "",
      type: "Expense",
      status: "Pending",
      amount: 2199,
      cashBalance: 48595.75,
      notes: "Due Dec 28",
      activityAt: "2026-12-25T10:00:00",
      deadlineIso: "2026-12-28",
    },
    {
      row: 11,
      dateIso: "2026-12-24",
      dateLabel: "Dec 24",
      timeIso: "18:30",
      timeLabel: "6:30 PM",
      description: "Weekly Supermarket Restock",
      account: "MariBank",
      source: "MariBank",
      category: "Groceries",
      storePlatform: "Landers",
      seller: "",
      type: "Expense",
      status: "Completed",
      amount: 4850,
      cashBalance: 50794.75,
      notes: "",
      activityAt: "2026-12-24T18:30:00",
    },
    {
      row: 12,
      dateIso: "2026-12-22",
      dateLabel: "Dec 22",
      timeIso: "",
      timeLabel: "",
      description: "Client Retainer Invoice",
      account: "MariBank",
      source: "MariBank",
      category: "Salary / Income",
      storePlatform: "",
      seller: "",
      type: "Income",
      status: "Pending",
      amount: 18500,
      cashBalance: 55644.75,
      notes: "",
      activityAt: "2026-12-22T08:00:00",
    },
    {
      row: 13,
      dateIso: "2026-12-20",
      dateLabel: "Dec 20",
      timeIso: "",
      timeLabel: "",
      description: "Mid-Month Payroll",
      account: "MariBank",
      source: "MariBank",
      category: "Salary / Income",
      storePlatform: "",
      seller: "",
      type: "Income",
      status: "Completed",
      amount: 55000,
      cashBalance: 55644.75,
      notes: "",
      activityAt: "2026-12-20T09:00:00",
    },
    {
      row: 14,
      dateIso: "2026-12-19",
      dateLabel: "Dec 19",
      timeIso: "",
      timeLabel: "",
      description: "GrabCar to BGC",
      account: "GCash",
      source: "GCash",
      category: "Transport & Delivery",
      storePlatform: "Grab",
      seller: "",
      type: "Expense",
      status: "Completed",
      amount: 620,
      cashBalance: 56264.75,
      notes: "",
      activityAt: "2026-12-19T14:20:00",
    },
    {
      row: 15,
      dateIso: "2026-12-18",
      dateLabel: "Dec 18",
      timeIso: "",
      timeLabel: "",
      description: "USB-C GaN Charger",
      account: "MariBank",
      source: "MariBank",
      category: "Shopping & Tech",
      storePlatform: "Shopee",
      seller: "",
      type: "Expense",
      status: "Completed",
      amount: 1890,
      cashBalance: 58154.75,
      notes: "",
      activityAt: "2026-12-18T11:10:00",
    },
    {
      row: 16,
      dateIso: "2026-12-16",
      dateLabel: "Dec 16",
      timeIso: "",
      timeLabel: "",
      description: "Cat Litter & Dry Food",
      account: "GCash",
      source: "GCash",
      category: "Cats",
      storePlatform: "Shopee",
      seller: "",
      type: "Expense",
      status: "Completed",
      amount: 1450,
      cashBalance: 59604.75,
      notes: "",
      activityAt: "2026-12-16T15:00:00",
    },
    {
      row: 17,
      dateIso: "2026-12-14",
      dateLabel: "Dec 14",
      timeIso: "",
      timeLabel: "",
      description: "Movie Tickets & Popcorn",
      account: "Cash",
      source: "Cash",
      category: "Leisure & Stays",
      storePlatform: "",
      seller: "",
      type: "Expense",
      status: "Completed",
      amount: 980,
      cashBalance: 60584.75,
      notes: "",
      activityAt: "2026-12-14T19:00:00",
    },
    {
      row: 18,
      dateIso: "2026-12-12",
      dateLabel: "Dec 12",
      timeIso: "",
      timeLabel: "",
      description: "Laundry Detergent & Tissue",
      account: "Cash",
      source: "Cash",
      category: "Household Items",
      storePlatform: "Watsons",
      seller: "",
      type: "Expense",
      status: "Completed",
      amount: 760,
      cashBalance: 61344.75,
      notes: "",
      activityAt: "2026-12-12T13:00:00",
    },
    {
      row: 19,
      dateIso: "2026-12-10",
      dateLabel: "Dec 10",
      timeIso: "",
      timeLabel: "",
      description: "Sunscreen & Cleanser",
      account: "GCash",
      source: "GCash",
      category: "Personal Care & Health",
      storePlatform: "Watsons",
      seller: "",
      type: "Expense",
      status: "Completed",
      amount: 1120,
      cashBalance: 62464.75,
      notes: "",
      activityAt: "2026-12-10T16:00:00",
    },
    {
      row: 20,
      dateIso: "2026-12-08",
      dateLabel: "Dec 8",
      timeIso: "",
      timeLabel: "",
      description: "Electricity Bill",
      account: "MariBank",
      source: "MariBank",
      category: "Bills & Utilities",
      storePlatform: "Meralco",
      seller: "",
      type: "Expense",
      status: "Pending",
      amount: 2001,
      cashBalance: 64465.75,
      notes: "",
      activityAt: "2026-12-08T09:00:00",
    },
  ],
};

export const MOCK_BOOTSTRAP_DATA: AppBootstrapData = {
  today: "2026-12-26",
  catalog: [
    {
      name: "Iced Americano",
      unitPrice: 165,
      category: "Food & Drinks",
      storePlatform: "Local Cafe",
      seller: "",
      notes: "",
    },
  ],
  recentExpenses: [
    {
      name: "GrabCar to BGC",
      account: "GCash",
      category: "Transport & Delivery",
      storePlatform: "Grab",
      type: "Expense",
      status: "Completed",
      amount: 620,
      notes: "",
      dateLabel: "Dec 19",
    },
  ],
  accounts: ["MariBank", "GCash", "Cash", "Maya Savings"],
  sources: ["MariBank", "GCash", "Cash", "Maya Savings"],
  categories: [
    "Food & Drinks",
    "Groceries",
    "Transport & Delivery",
    "Bills & Utilities",
    "Shopping & Tech",
    "Leisure & Stays",
    "Household Items",
    "Personal Care & Health",
    "Cats",
    "Salary / Income",
  ],
  storePlatforms: ["Shopee", "Lazada", "Grab", "Landers", "Watsons"],
  sellers: [],
  types: ["Expense", "Income", "Savings"],
  statuses: ["Completed", "Pending"],
};

export async function mountApp(
  page: Page,
  options: { darkMode?: boolean } = {},
) {
  const darkMode = options.darkMode ?? false;
  const homeData: HomeDashboardData = {
    ...MOCK_HOME_DATA,
    darkMode,
  };

  await page.addInitScript(
    ({ initialHome, initialBootstrap, initialDark }) => {
      window.localStorage.setItem("ft_dark_mode", initialDark ? "1" : "0");
      window.localStorage.setItem("ft_hide_amounts", "0");
      window.localStorage.setItem("ft_monthly_salary", "60000");

      const calls: Array<{ fn: string; args: unknown[] }> = [];
      (window as unknown as { __gasCalls: typeof calls }).__gasCalls = calls;

      const handlers: Record<string, (...args: unknown[]) => unknown> = {
        getInitialAppData: () => ({ home: initialHome, bootstrap: initialBootstrap }),
        getHomeDashboardData: () => initialHome,
        getAppBootstrapData: () => initialBootstrap,
        setIncludeSavings: (next: unknown) => ({
          includeSavings: Boolean(next),
          projectedMonthEnd: Boolean(next)
            ? initialHome.kpis.projectedMonthEnd + initialHome.kpis.savings
            : initialHome.kpis.projectedMonthEnd,
        }),
        setHideAmounts: (next: unknown) => ({ hideAmounts: Boolean(next) }),
        setDarkMode: (next: unknown) => ({ darkMode: Boolean(next) }),
        addExpenseEntry: (payload: unknown) => {
          const p = (payload || {}) as Record<string, unknown>;
          return {
            success: true,
            row: 99,
            transaction: {
              row: 99,
              dateIso: String(p.date || initialHome.todayIso),
              dateLabel: "Dec 26",
              timeIso: String(p.time || ""),
              timeLabel: "",
              description: String(p.description || ""),
              account: String(p.account || "GCash"),
              source: String(p.account || "GCash"),
              category: String(p.category || ""),
              storePlatform: String(p.storePlatform || ""),
              seller: String(p.storePlatform || ""),
              type: String(p.type || "Expense"),
              status: String(p.status || "Completed"),
              amount: Number(p.amount) || 0,
              cashBalance: 0,
              notes: String(p.notes || ""),
              activityAt: Date.now(),
              deadlineIso: String(p.deadline || ""),
            },
          };
        },
        updateExpenseEntry: (payload: unknown) => {
          const p = (payload || {}) as Record<string, unknown>;
          return {
            success: true,
            row: Number(p.row) || 9,
          };
        },
        deleteExpenseEntry: (row: unknown) => ({ success: true, row: Number(row) || 9 }),
        markTransactionPaid: (row: unknown) => ({
          success: true,
          row: Number(row) || 9,
          activityAt: Date.now(),
        }),
        upsertSource: (payload: unknown) => {
          const p = (payload || {}) as {
            id?: string;
            name?: string;
            currentBalance?: number;
            type?: "Spendable" | "Savings";
          };
          return {
            ok: true,
            source: {
              id: p.id || "src-new",
              name: String(p.name || ""),
              baseBalance: Number(p.currentBalance) || 0,
              currentBalance: Number(p.currentBalance) || 0,
              type: p.type || "Spendable",
              balanceAsOf: Date.now(),
            },
          };
        },
        deleteSource: (idOrName: unknown) => ({ ok: true, id: String(idOrName || "") }),
        addCategory: (name: unknown) => ({ ok: true, name: String(name || "") }),
        setCategoryStyle: (name: unknown) => ({ ok: true, name: String(name || "") }),
        renameCategory: (oldName: unknown, newName: unknown) => ({
          ok: true,
          oldName: String(oldName || ""),
          newName: String(newName || ""),
        }),
        deleteCategory: (name: unknown) => ({ ok: true, deleted: String(name || "") }),
        saveBudgets: (payload: unknown) => {
          const p = (payload || {}) as {
            month?: string;
            totalLimit?: number;
            needsLimit?: number;
            wantsLimit?: number;
            categoryLimits?: Record<string, number>;
            styleUpdates?: Record<string, { icon?: string; color?: string; bucket?: "needs" | "wants" }>;
          };
          const next = [
            ...(p.totalLimit && p.totalLimit > 0
              ? [{ category: "__TOTAL__", limit: p.totalLimit, month: p.month || "" }]
              : []),
            ...(p.needsLimit && p.needsLimit > 0
              ? [{ category: "__NEEDS__", limit: p.needsLimit, month: p.month || "" }]
              : []),
            ...(p.wantsLimit && p.wantsLimit > 0
              ? [{ category: "__WANTS__", limit: p.wantsLimit, month: p.month || "" }]
              : []),
            ...Object.entries(p.categoryLimits || {})
              .filter(([, v]) => v > 0)
              .map(([category, limit]) => ({
                category,
                limit,
                month: p.month || "",
              })),
          ];
          const nextStyles = p.styleUpdates
            ? { ...(initialHome.categoryStyles || {}) }
            : undefined;
          if (nextStyles && p.styleUpdates) {
            for (const [k, v] of Object.entries(p.styleUpdates)) {
              const key = k.trim().toLowerCase();
              const prev = nextStyles[key] || { icon: "", color: "" };
              nextStyles[key] = {
                icon: v.icon !== undefined ? v.icon : prev.icon,
                color: v.color !== undefined ? v.color : prev.color,
                ...(v.bucket ?? prev.bucket ? { bucket: v.bucket ?? prev.bucket } : {}),
              };
            }
          }
          return {
            ok: true,
            budgets: next,
            ...(nextStyles ? { categoryStyles: nextStyles } : {}),
          };
        },
      };

      const makeRunner = (
        onSuccess?: (res: unknown) => void,
        onFailure?: (err: Error) => void,
      ) => {
        const proxy: Record<string, unknown> = {
          withSuccessHandler: (cb: (res: unknown) => void) =>
            makeRunner(cb, onFailure),
          withFailureHandler: (cb: (err: Error) => void) =>
            makeRunner(onSuccess, cb),
        };
        for (const [fnName, impl] of Object.entries(handlers)) {
          proxy[fnName] = (...args: unknown[]) => {
            calls.push({ fn: fnName, args });
            setTimeout(() => {
              try {
                onSuccess?.(impl(...args));
              } catch (err) {
                onFailure?.(err instanceof Error ? err : new Error(String(err)));
              }
            }, 0);
          };
        }
        return proxy;
      };

      (window as unknown as { google: unknown }).google = {
        script: {
          run: makeRunner(),
        },
      };
    },
    {
      initialHome: homeData,
      initialBootstrap: MOCK_BOOTSTRAP_DATA,
      initialDark: darkMode,
    },
  );

  await page.goto("/src/app.html");
  await page.getByText("Total Balance").waitFor({ state: "visible" });
}

export async function openMetrics(page: Page) {
  await page.getByRole("button", { name: /View metrics/i }).click();
  await page.getByText("Spending breakdown").waitFor({ state: "visible" });
}

export async function openAllSources(page: Page) {
  await page.getByRole("button", { name: /View all sources/i }).click();
  await page.getByRole("heading", { name: "Sources" }).waitFor({ state: "visible" });
}

export async function openExpenseForm(page: Page) {
  await page.getByRole("button", { name: /New entry/i }).click();
  await page.getByLabel("Amount").waitFor({ state: "visible" });
}

export async function openSourceDetail(page: Page) {
  await page.locator('[data-slot="source-row"]').first().click();
  await page.getByLabel("Balance").waitFor({ state: "visible" });
}

export async function openBudgets(page: Page) {
  await page.getByRole("button", { name: /View budgets/i }).click();
  await page.getByText("Monthly Limit").waitFor({ state: "visible" });
}
