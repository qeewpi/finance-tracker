export interface Transaction {
  row: number;
  dateIso: string;
  dateLabel: string;
  timeIso: string;
  timeLabel: string;
  description: string;
  account: string;
  source: string;
  category: string;
  storePlatform: string;
  seller: string;
  type: "Expense" | "Income" | string;
  status: "Completed" | "Pending" | string;
  amount: number;
  cashBalance: number;
  notes: string;
  activityAt: string | number | null;
  deadlineIso?: string;
  isRecurring?: boolean;
  isProjected?: boolean;
}

export interface SourceItem {
  rowNumber?: number;
  id: string;
  name: string;
  currentBalance: number;
  baseBalance?: number;
  type: "Spendable" | "Savings";
  updatedAt?: string;
  balanceAsOf?: string | number | null;
}

export interface HomeKPIs {
  availableCash: number;
  savings: number;
  expected: number;
  unpaid: number;
  projectedMonthEnd: number;
  includeSavings: boolean;
}

export type BudgetBucket = "needs" | "wants";

export interface CategoryStyle {
  icon: string;
  color: string;
  bucket?: BudgetBucket;
}

export type CategoryStylesMap = Record<string, CategoryStyle>;

export interface BudgetRule {
  category: string;
  limit: number;
  month: string;
  notes?: string;
}

export interface RecurringRule {
  id: string;
  description: string;
  account: string;
  category: string;
  storePlatform: string;
  type: string;
  amount: number;
  billingDay: number;
  repeatUntil: string;
  lastGeneratedMonth: string;
  notes?: string;
}

export interface HomeDashboardData {
  monthLabel: string;
  todayIso: string;
  hideAmounts?: boolean;
  darkMode?: boolean;
  kpis: HomeKPIs;
  balances: unknown[];
  sources: SourceItem[];
  transactions: Transaction[];
  categoryStyles?: CategoryStylesMap;
  budgets?: BudgetRule[];
  recurringRules?: RecurringRule[];
}

export interface CatalogItem {
  name: string;
  unitPrice: number;
  category: string;
  storePlatform: string;
  seller: string;
  notes: string;
}

export interface RecentExpenseItem {
  name: string;
  account: string;
  category: string;
  storePlatform: string;
  type: string;
  status: string;
  amount: number;
  notes: string;
  dateLabel: string;
}

export interface AppBootstrapData {
  today: string;
  catalog: CatalogItem[];
  recentExpenses: RecentExpenseItem[];
  accounts: string[];
  sources: string[];
  categories: string[];
  storePlatforms: string[];
  storePlatformCounts?: Record<string, number>;
  sellers: string[];
  types: string[];
  statuses: string[];
}

export interface ExpenseEntryPayload {
  row?: number;
  date: string;
  time: string;
  description: string;
  account: string;
  category: string;
  storePlatform: string;
  type: string;
  status: string;
  amount: number;
  notes: string;
  deadline?: string;
  isRecurring?: boolean;
  recurringUntil?: string;
  recurringChanged?: boolean;
}

export interface InitialAppData {
  home: HomeDashboardData;
  bootstrap: AppBootstrapData;
}

export interface CategoryStyleUpdate {
  icon?: string;
  color?: string;
  bucket?: BudgetBucket;
}

export interface BudgetSavePayload {
  month: string;
  totalLimit: number;
  needsLimit: number;
  wantsLimit: number;
  categoryLimits: Record<string, number>;
  styleUpdates?: Record<string, CategoryStyleUpdate>;
}

export interface ParsedExpenseResult {
  amount: number;
  date: string;
  time: string;
  deadline?: string;
  description: string;
  account: string;
  category: string;
  storePlatform: string;
  type: string;
  status: string;
  notes: string;
}
