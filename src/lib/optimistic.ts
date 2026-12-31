import type {
  AppBootstrapData,
  BudgetRule,
  BudgetSavePayload,
  CategoryStyleUpdate,
  CategoryStylesMap,
  ExpenseEntryPayload,
  HomeDashboardData,
  RecentExpenseItem,
  SourceItem,
  Transaction,
} from "@/types/finance";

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

export function normalizeCategory(value: string | undefined | null): string {
  const category = String(value || "").trim();
  const key = category
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
  if (
    [
      "food",
      "food and drink",
      "food and drinks",
      "food and dining",
      "food dining",
      "dining",
      "drinks",
    ].includes(key)
  ) {
    return "Food & Drinks";
  }
  if (["groceries", "grocery", "supermarket"].includes(key)) return "Groceries";
  if (
    [
      "transport",
      "transportation",
      "transport and delivery",
      "delivery",
      "commute",
      "ride",
      "rides",
    ].includes(key)
  ) {
    return "Transport & Delivery";
  }
  if (
    [
      "household",
      "household items",
      "household supplies",
      "household supply",
      "household and lifestyle",
      "household and personal care",
      "laundry",
      "overseas china",
    ].includes(key) ||
    /^(洗衣粉|洗衣液|柔顺剂|洗洁精|抽纸|面巾纸)/.test(category)
  ) {
    return "Household Items";
  }
  if (
    [
      "personal care",
      "personal care and health",
      "beauty and personal care",
      "beauty personal care",
      "health",
      "healthcare",
      "skincare",
    ].includes(key) ||
    /^洗发水/.test(category)
  ) {
    return "Personal Care & Health";
  }
  if (
    [
      "shopping",
      "shopping and tech",
      "tech",
      "gadgets",
      "electronics",
      "apparel",
      "clothing",
    ].includes(key)
  ) {
    return "Shopping & Tech";
  }
  if (
    ["leisure", "leisure and stays", "stays", "entertainment", "gaming", "outings"].includes(
      key,
    )
  ) {
    return "Leisure & Stays";
  }
  if (["gift", "gifts"].includes(key)) return "Gifts";
  if (
    ["utilities", "bills", "bill and utilities", "bills and utilities", "subscriptions"].includes(
      key,
    )
  ) {
    return "Bills & Utilities";
  }
  if (["pet care and supplies", "pet care", "pet supplies", "pets", "pets and cats", "cats"].includes(key)) {
    return "Cats";
  }
  if (["salary", "13th month pay"].includes(key)) return "Salary / Income";
  if (key === "money transfer") return "Personal Transfer";
  return category;
}

export function normalizeStatus(value: string | undefined | null): string {
  const s = String(value || "").trim();
  if (!s || s === "Paid" || s === "On Hand" || s === "Completed") return "Completed";
  if (s === "Unpaid" || s === "Expected" || s === "Pending") return "Pending";
  return s;
}

const STORE_PLATFORM_ACRONYMS = new Set([
  "PLDT",
  "DALI",
  "BPI",
  "BDO",
  "SM",
  "G2G",
  "M2",
  "KFC",
  "ATM",
  "BIR",
  "SSS",
  "NBI",
  "DFA",
  "LTO",
  "MRT",
  "LRT",
  "DOH",
  "PSA",
  "HQ",
]);

const STORE_PLATFORM_ALIASES: Record<string, string> = {
  pinduoduo: "Pinduoduo",
  pdd: "Pinduoduo",
  meralco: "Meralco",
  maynilad: "Maynilad",
  pldt: "PLDT",
  dali: "DALI",
  "move it": "Move It",
  moveit: "Move It",
  "grab moveit": "Move It",
  "grab move it": "Move It",
  llaollao: "llaollao",
  "llao llao": "llaollao",
  "llao ilao": "llaollao",
  ilaoilao: "llaollao",
  "ilao ilao": "llaollao",
  jco: "J.CO Donuts",
  "jco donuts": "J.CO Donuts",
  "j co": "J.CO Donuts",
  "j co donuts": "J.CO Donuts",
  "high mart": "High Mart",
  highmart: "High Mart",
  "mala malatang": "Mala Malatang",
  bench: "Bench",
  mikalayaan: "Mikalayaan",
  "shopee spaylater": "Shopee SPayLater",
  spaylater: "Shopee SPayLater",
  "shopee sloan": "Shopee SLoan",
  sloan: "Shopee SLoan",
  "shopee food": "Shopee Food",
  shopeefood: "Shopee Food",
  "tiktok shop": "TikTok Shop",
  tiktok: "TikTok Shop",
  "local grocery": "Local Grocery",
  "local grocery store": "Local Grocery",
  "local grocery store user purchased": "Local Grocery",
  "local supermarket philippines": "Local Grocery",
  "local grocery supermarket": "Local Grocery",
  "7 eleven": "7-Eleven",
  "7eleven": "7-Eleven",
  "7 11": "7-Eleven",
  g2g: "G2G",
  m2: "M2",
  gcash: "GCash",
  maribank: "MariBank",
  seabank: "MariBank",
  maya: "Maya",
};

function stripMarketplaceSubstore(cleaned: string): string {
  const dashIdx = cleaned.indexOf(" - ");
  if (dashIdx > 0) {
    const prefix = cleaned.slice(0, dashIdx).trim();
    const prefixKey = prefix.toLowerCase();
    if (
      prefixKey === "pinduoduo" ||
      prefixKey === "shopee" ||
      prefixKey === "lazada" ||
      prefixKey === "tiktok shop"
    ) {
      return prefix;
    }
  }
  return cleaned;
}

function storePlatformKey(value: string): string {
  return value
    .toLowerCase()
    .replace(/&/g, "and")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

export function normalizeStorePlatform(
  value: string | undefined | null,
  existingOptions?: string[],
): string {
  const raw = String(value || "").trim().replace(/\s+/g, " ");
  if (!raw) return "";

  const cleaned = stripMarketplaceSubstore(raw);
  const key = storePlatformKey(cleaned);
  if (STORE_PLATFORM_ALIASES[key]) {
    return STORE_PLATFORM_ALIASES[key];
  }

  if (Array.isArray(existingOptions)) {
    const lower = cleaned.toLowerCase();
    const matched = existingOptions.find(
      (opt) => String(opt || "").trim().toLowerCase() === lower,
    );
    if (matched) return matched.trim();
  }

  if (
    cleaned.length >= 4 &&
    cleaned === cleaned.toUpperCase() &&
    /[A-Z]/.test(cleaned) &&
    !STORE_PLATFORM_ACRONYMS.has(cleaned)
  ) {
    return cleaned
      .split(" ")
      .map((word) => {
        if (!word) return "";
        if (STORE_PLATFORM_ACRONYMS.has(word)) return word;
        return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
      })
      .join(" ");
  }

  return cleaned;
}

export function findCanonicalStorePlatform(
  query: string,
  options: string[],
): string | null {
  const trimmed = String(query || "").trim().replace(/\s+/g, " ");
  if (!trimmed) return null;

  const cleaned = stripMarketplaceSubstore(trimmed);
  const lower = cleaned.toLowerCase();
  const direct = options.find((opt) => opt.trim().toLowerCase() === lower);
  if (direct) return direct.trim();

  const alias = STORE_PLATFORM_ALIASES[storePlatformKey(cleaned)];
  if (alias) {
    const optionMatch = options.find(
      (opt) => opt.trim().toLowerCase() === alias.toLowerCase(),
    );
    return optionMatch ? optionMatch.trim() : alias;
  }

  return null;
}

export function formatDateLabel(iso: string): string {
  const parts = String(iso || "").split("-");
  if (parts.length !== 3) return iso;
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!Number.isFinite(monthIdx) || monthIdx < 0 || monthIdx > 11 || !Number.isFinite(day)) {
    return iso;
  }
  return `${MONTH_SHORT[monthIdx]} ${day}`;
}

export function formatTimeLabel(time24: string): string {
  const trimmed = String(time24 || "").trim();
  if (!trimmed) return "";
  const [hStr, mStr] = trimmed.split(":");
  const hours = Number(hStr);
  const minutes = Number(mStr);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) return "";
  const period = hours >= 12 ? "PM" : "AM";
  const hour12 = hours % 12 || 12;
  return `${hour12}:${String(minutes).padStart(2, "0")} ${period}`;
}

export function toEpochMs(value: string | number | null | undefined): number {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (!value) return 0;
  const parsed = Date.parse(String(value));
  return Number.isFinite(parsed) ? parsed : 0;
}

export function transactionBalanceDelta(tx: {
  status?: string;
  type?: string;
  amount?: number;
}): number {
  if (normalizeStatus(tx.status) !== "Completed") return 0;
  const type = String(tx.type || "Expense").trim();
  if (type !== "Expense" && type !== "Income") return 0;
  const amount = Math.abs(Number(tx.amount) || 0);
  return type === "Expense" ? -amount : amount;
}

export function sortTransactions(list: Transaction[]): Transaction[] {
  return [...list].sort((a, b) => {
    if (a.dateIso !== b.dateIso) return a.dateIso < b.dateIso ? 1 : -1;
    if ((a.timeIso || "") !== (b.timeIso || "")) {
      return (a.timeIso || "") < (b.timeIso || "") ? 1 : -1;
    }
    return b.row - a.row;
  });
}

export function recomputeHomeData(
  data: HomeDashboardData,
  fallbackBalanceDeltas?: Array<{ account: string; delta: number }>,
): HomeDashboardData {
  const transactions = data.transactions || [];
  const byAccount = new Map<string, Transaction[]>();
  for (const tx of transactions) {
    const key = tx.account || "";
    const list = byAccount.get(key);
    if (list) {
      list.push(tx);
    } else {
      byAccount.set(key, [tx]);
    }
  }

  const deltaByAccount = new Map<string, number>();
  if (fallbackBalanceDeltas?.length) {
    for (const item of fallbackBalanceDeltas) {
      if (!item.account || !item.delta) continue;
      deltaByAccount.set(
        item.account,
        (deltaByAccount.get(item.account) ?? 0) + item.delta,
      );
    }
  }

  const sources: SourceItem[] = (data.sources || []).map((src) => {
    if (typeof src.baseBalance === "number" && Number.isFinite(src.baseBalance)) {
      const matching = byAccount.get(src.name) ?? [];
      const balanceAsOfMs = toEpochMs(src.balanceAsOf);
      const adjustment = matching.reduce((sum, tx) => {
        if (balanceAsOfMs > 0 && toEpochMs(tx.activityAt) <= balanceAsOfMs) {
          return sum;
        }
        return sum + transactionBalanceDelta(tx);
      }, 0);
      return {
        ...src,
        currentBalance: src.baseBalance + adjustment,
      };
    }

    const fallbackDelta = deltaByAccount.get(src.name) ?? 0;
    if (fallbackDelta !== 0) {
      return {
        ...src,
        currentBalance: (Number(src.currentBalance) || 0) + fallbackDelta,
      };
    }
    return src;
  });

  const availableCash = sources
    .filter((s) => s.type === "Spendable")
    .reduce((sum, s) => sum + (Number(s.currentBalance) || 0), 0);
  const savings = sources
    .filter((s) => s.type === "Savings")
    .reduce((sum, s) => sum + (Number(s.currentBalance) || 0), 0);

  let expected = 0;
  let unpaid = 0;
  let projectedUnpaid = 0;
  const currentMonthPrefix = (data.todayIso || "").slice(0, 7);

  for (const tx of transactions) {
    if (normalizeStatus(tx.status) !== "Pending") continue;
    const amount = Math.abs(Number(tx.amount) || 0);
    if (tx.type === "Income") {
      expected += amount;
    } else if (tx.type === "Expense") {
      unpaid += amount;
      if (
        !currentMonthPrefix ||
        !tx.deadlineIso ||
        tx.deadlineIso.slice(0, 7) === currentMonthPrefix
      ) {
        projectedUnpaid += amount;
      }
    }
  }

  const includeSavings = Boolean(data.kpis?.includeSavings);
  const projectedMonthEnd =
    (includeSavings ? availableCash + savings : availableCash) +
    expected -
    projectedUnpaid;

  return {
    ...data,
    sources,
    kpis: {
      availableCash,
      savings,
      expected,
      unpaid,
      projectedMonthEnd,
      includeSavings,
    },
  };
}

export function buildOptimisticTransaction(
  row: number,
  payload: ExpenseEntryPayload,
  activityAt: number,
): Transaction {
  const dateIso = String(payload.date || "").trim();
  const timeIso = String(payload.time || "").trim();
  const description = String(payload.description || "").trim() || "(Untitled)";
  const account = String(payload.account || "").trim() || "General";
  const category = normalizeCategory(payload.category);
  const storePlatform = normalizeStorePlatform(payload.storePlatform);
  const type = String(payload.type || "Expense").trim() || "Expense";
  const status = normalizeStatus(payload.status);
  const amount = Math.abs(Number(payload.amount) || 0);
  const deadlineIso =
    type === "Expense" && status === "Pending"
      ? String(payload.deadline || "").trim()
      : "";

  return {
    row,
    dateIso,
    dateLabel: formatDateLabel(dateIso),
    timeIso,
    timeLabel: formatTimeLabel(timeIso),
    description,
    account,
    source: account,
    category,
    storePlatform,
    seller: storePlatform,
    type,
    status,
    amount,
    cashBalance: 0,
    notes: String(payload.notes || "").trim(),
    activityAt,
    deadlineIso,
    isRecurring: Boolean(payload.isRecurring),
  };
}

export function syncBootstrapFromHome(
  prev: AppBootstrapData | null,
  home: HomeDashboardData,
  extraCategories?: string[],
): AppBootstrapData | null {
  if (!prev) return prev;

  const accountSet = new Set<string>();
  const categorySet = new Set<string>(prev.categories || []);
  const storeMap = new Map<string, { name: string; count: number }>();

  const touchStore = (raw: string | undefined, increment: number) => {
    const normalized = normalizeStorePlatform(raw);
    if (!normalized) return;
    const key = normalized.toLowerCase();
    const existing = storeMap.get(key);
    if (existing) {
      existing.count += increment;
    } else {
      storeMap.set(key, { name: normalized, count: increment });
    }
  };

  for (const existingStore of prev.storePlatforms || []) {
    touchStore(existingStore, 0);
  }

  for (const s of home.sources || []) {
    if (s.name?.trim()) accountSet.add(s.name.trim());
  }
  for (const c of extraCategories || []) {
    if (c?.trim()) categorySet.add(c.trim());
  }

  const recentExpenses: RecentExpenseItem[] = [];
  const seenRecentKeys = new Set<string>();

  for (const tx of home.transactions || []) {
    if (tx.category?.trim()) categorySet.add(tx.category.trim());
    touchStore(tx.storePlatform, 1);

    if (tx.type !== "Expense" || !tx.description?.trim()) continue;
    const normStore = normalizeStorePlatform(tx.storePlatform);
    const dedupKey = [
      tx.description.toLowerCase(),
      (tx.category || "").toLowerCase(),
      normStore.toLowerCase(),
    ].join("|");
    if (seenRecentKeys.has(dedupKey)) continue;
    seenRecentKeys.add(dedupKey);

    if (recentExpenses.length < 80) {
      recentExpenses.push({
        name: tx.description,
        account: tx.account,
        category: tx.category,
        storePlatform: normStore,
        type: tx.type,
        status: tx.status,
        amount: tx.amount,
        notes: tx.notes,
        dateLabel: tx.dateLabel,
      });
    }
  }

  const sortedStores = Array.from(storeMap.values()).sort((a, b) => {
    if (b.count !== a.count) return b.count - a.count;
    return a.name.localeCompare(b.name);
  });
  const storePlatforms = sortedStores.map((entry) => entry.name);
  const storePlatformCounts: Record<string, number> = {};
  for (const entry of sortedStores) {
    if (entry.count > 0) {
      storePlatformCounts[entry.name] = entry.count;
    }
  }

  const accounts = Array.from(accountSet);

  return {
    ...prev,
    accounts,
    sources: accounts,
    categories: Array.from(categorySet),
    storePlatforms,
    storePlatformCounts,
    sellers: storePlatforms,
    recentExpenses,
  };
}

export function applyBudgetUpdate(
  prevBudgets: BudgetRule[] | undefined,
  payload: BudgetSavePayload,
): BudgetRule[] {
  const monthScope = String(payload.month || "").trim().slice(0, 7);
  const kept = (prevBudgets || []).filter(
    (b) => String(b.month || "") !== monthScope,
  );
  const next: BudgetRule[] = [...kept];

  const totalLimit = Math.max(0, Number(payload.totalLimit) || 0);
  const needsLimit = Math.max(0, Number(payload.needsLimit) || 0);
  const wantsLimit = Math.max(0, Number(payload.wantsLimit) || 0);

  if (totalLimit > 0) {
    next.push({ category: "__TOTAL__", limit: totalLimit, month: monthScope, notes: "" });
  }
  if (needsLimit > 0) {
    next.push({ category: "__NEEDS__", limit: needsLimit, month: monthScope, notes: "" });
  }
  if (wantsLimit > 0) {
    next.push({ category: "__WANTS__", limit: wantsLimit, month: monthScope, notes: "" });
  }
  for (const [cat, rawVal] of Object.entries(payload.categoryLimits || {})) {
    const trimmed = cat.trim();
    const val = Math.max(0, Number(rawVal) || 0);
    if (trimmed && val > 0) {
      next.push({ category: trimmed, limit: val, month: monthScope, notes: "" });
    }
  }
  return next;
}

export function applyStyleUpdates(
  prev: CategoryStylesMap | undefined,
  updates: Record<string, CategoryStyleUpdate>,
): CategoryStylesMap {
  const next: CategoryStylesMap = { ...(prev || {}) };
  for (const [rawKey, entry] of Object.entries(updates)) {
    const key = rawKey.trim().toLowerCase();
    if (!key || !entry) continue;
    const existing = next[key];
    const icon = entry.icon !== undefined ? String(entry.icon).trim() : (existing?.icon ?? "");
    const color =
      entry.color !== undefined ? String(entry.color).trim() : (existing?.color ?? "");
    const bucket = entry.bucket ?? existing?.bucket;
    next[key] = bucket ? { icon, color, bucket } : { icon, color };
  }
  return next;
}
