import {
  ArrowDownLeft,
  ArrowLeftRight,
  ArrowUpRight,
  BookOpen,
  Briefcase,
  Bus,
  Car,
  Cat,
  CheckCircle2,
  Circle,
  Clock,
  Coffee,
  CreditCard,
  Dumbbell,
  Film,
  Fuel,
  Gamepad2,
  Gift,
  HeartPulse,
  Home,
  Landmark,
  Music,
  Package,
  PawPrint,
  PiggyBank,
  Pill,
  Plane,
  Receipt,
  ShoppingBag,
  ShoppingCart,
  Smartphone,
  Sparkles,
  Tag,
  Utensils,
  Wallet,
  Wifi,
  Zap,
  type LucideIcon,
} from "lucide-react";
import type { BudgetBucket, CategoryStyle, CategoryStylesMap } from "@/types/finance";

export function TypeStatusIcon({
  value,
  className = "size-4",
}: {
  value: string;
  className?: string;
}) {
  switch (value) {
    case "Expense":
      return <ArrowUpRight className={className} />;
    case "Income":
      return <ArrowDownLeft className={className} />;
    case "Savings":
      return <Landmark className={className} />;
    case "Spendable":
      return <CreditCard className={className} />;
    case "Completed":
      return <CheckCircle2 className={className} />;
    case "Pending":
      return <Clock className={className} />;
    default:
      return <Circle className={className} />;
  }
}

export const CATEGORY_COLOR_OPTIONS = [
  { key: "blue", label: "Blue" },
  { key: "sky", label: "Sky" },
  { key: "cyan", label: "Cyan" },
  { key: "orange", label: "Orange" },
  { key: "amber", label: "Amber" },
  { key: "lime", label: "Lime" },
  { key: "green", label: "Green" },
  { key: "teal", label: "Teal" },
  { key: "indigo", label: "Indigo" },
  { key: "purple", label: "Purple" },
  { key: "pink", label: "Pink" },
  { key: "rose", label: "Rose" },
  { key: "red", label: "Red" },
  { key: "neutral", label: "Neutral" },
] as const;

export type CategoryColorKey = (typeof CATEGORY_COLOR_OPTIONS)[number]["key"];

const VALID_COLORS = new Set<string>(CATEGORY_COLOR_OPTIONS.map((c) => c.key));

export const CATEGORY_ICON_OPTIONS: Array<{
  key: string;
  label: string;
  Icon: LucideIcon;
}> = [
  { key: "utensils", label: "Food", Icon: Utensils },
  { key: "coffee", label: "Coffee", Icon: Coffee },
  { key: "shopping-cart", label: "Groceries", Icon: ShoppingCart },
  { key: "shopping-bag", label: "Shopping", Icon: ShoppingBag },
  { key: "car", label: "Transport", Icon: Car },
  { key: "bus", label: "Commute", Icon: Bus },
  { key: "plane", label: "Travel", Icon: Plane },
  { key: "fuel", label: "Fuel", Icon: Fuel },
  { key: "home", label: "Household", Icon: Home },
  { key: "receipt", label: "Bills", Icon: Receipt },
  { key: "zap", label: "Utilities", Icon: Zap },
  { key: "wifi", label: "Internet", Icon: Wifi },
  { key: "smartphone", label: "Phone", Icon: Smartphone },
  { key: "heart-pulse", label: "Health", Icon: HeartPulse },
  { key: "pill", label: "Medicine", Icon: Pill },
  { key: "cat", label: "Cats", Icon: Cat },
  { key: "paw-print", label: "Pets", Icon: PawPrint },
  { key: "gamepad-2", label: "Leisure", Icon: Gamepad2 },
  { key: "film", label: "Movies", Icon: Film },
  { key: "music", label: "Music", Icon: Music },
  { key: "gift", label: "Gifts", Icon: Gift },
  { key: "sparkles", label: "Personal Care", Icon: Sparkles },
  { key: "dumbbell", label: "Fitness", Icon: Dumbbell },
  { key: "book-open", label: "Books", Icon: BookOpen },
  { key: "wallet", label: "Income", Icon: Wallet },
  { key: "landmark", label: "Loan / Bank", Icon: Landmark },
  { key: "credit-card", label: "Card", Icon: CreditCard },
  { key: "arrow-left-right", label: "Transfer", Icon: ArrowLeftRight },
  { key: "piggy-bank", label: "Savings", Icon: PiggyBank },
  { key: "briefcase", label: "Work", Icon: Briefcase },
  { key: "package", label: "Delivery", Icon: Package },
  { key: "tag", label: "General", Icon: Tag },
];

const ICON_BY_KEY = new Map<string, LucideIcon>(
  CATEGORY_ICON_OPTIONS.map((item) => [item.key, item.Icon]),
);

const DEFAULT_CATEGORY_STYLES: Record<string, CategoryStyle> = {
  "food & drinks": { icon: "utensils", color: "amber" },
  groceries: { icon: "shopping-cart", color: "green" },
  "transport & delivery": { icon: "car", color: "orange" },
  "household items": { icon: "home", color: "blue" },
  "personal care & health": { icon: "heart-pulse", color: "teal" },
  "shopping & tech": { icon: "shopping-bag", color: "indigo" },
  "leisure & stays": { icon: "gamepad-2", color: "purple" },
  gifts: { icon: "gift", color: "pink" },
  "bills & utilities": { icon: "receipt", color: "sky" },
  "loan / bnpl": { icon: "landmark", color: "red" },
  cats: { icon: "cat", color: "rose" },
  "personal transfer": { icon: "arrow-left-right", color: "cyan" },
  "salary / income": { icon: "wallet", color: "lime" },
  uncategorized: { icon: "tag", color: "neutral" },
};

export function resolveCategoryStyle(
  category: string | undefined,
  customStyles?: CategoryStylesMap,
): CategoryStyle {
  const key = (category || "").trim().toLowerCase();
  const custom =
    key && customStyles
      ? customStyles[key] ||
        Object.entries(customStyles).find(([k]) => k.toLowerCase() === key)?.[1]
      : undefined;

  const fallback = DEFAULT_CATEGORY_STYLES[key] || {
    icon: "tag",
    color: "neutral",
  };

  const icon =
    custom?.icon && ICON_BY_KEY.has(custom.icon) ? custom.icon : fallback.icon;
  const color =
    custom?.color && VALID_COLORS.has(custom.color)
      ? custom.color
      : fallback.color;

  return { icon, color };
}

export function getCategorySoftTintCss(color: string): {
  backgroundColor: string;
  color: string;
} {
  const safe = VALID_COLORS.has(color) ? color : "neutral";
  return {
    backgroundColor: `var(--cat-${safe}-bg)`,
    color: `var(--cat-${safe}-fg)`,
  };
}

export function getCategorySolidColor(color: string): string {
  const safe = VALID_COLORS.has(color) ? color : "neutral";
  return `var(--cat-${safe}-solid)`;
}

export function CategoryIconGlyph({
  iconKey,
  className = "size-4",
}: {
  iconKey: string;
  className?: string;
}) {
  const Icon = ICON_BY_KEY.get(iconKey) ?? Tag;
  return <Icon className={className} />;
}

export function CategoryAvatar({
  category,
  categoryStyles,
  styleOverride,
  size = "md",
}: {
  category?: string;
  categoryStyles?: CategoryStylesMap;
  styleOverride?: CategoryStyle;
  size?: "sm" | "md";
}) {
  const resolved = styleOverride ?? resolveCategoryStyle(category, categoryStyles);
  const sizeCls = size === "sm" ? "size-7" : "size-9";
  const iconCls = size === "sm" ? "size-3.5" : "size-4";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full ${sizeCls}`}
      style={getCategorySoftTintCss(resolved.color)}
    >
      <CategoryIconGlyph iconKey={resolved.icon} className={iconCls} />
    </span>
  );
}

const SOURCE_COLOR_MAP: Array<{
  match: RegExp;
  bg: string;
  fg: string;
  abbr: string;
  cardBg: string;
}> = [
  { match: /maribank|seabank/i, bg: "bg-[#ff6b00]", fg: "text-primary-foreground", abbr: "M", cardBg: "bg-[#fff4ec] hover:bg-[#ffeadc] dark:bg-[#2a1a10] dark:hover:bg-[#362216]" },
  { match: /gcash/i, bg: "bg-[#007dfe]", fg: "text-primary-foreground", abbr: "G", cardBg: "bg-[#eef5ff] hover:bg-[#e0edff] dark:bg-[#101f33] dark:hover:bg-[#162a45]" },
  { match: /maya/i, bg: "bg-[#00b14f]", fg: "text-primary-foreground", abbr: "M", cardBg: "bg-[#edfbf2] hover:bg-[#dcf7e5] dark:bg-[#10291b] dark:hover:bg-[#163624]" },
  { match: /gotyme/i, bg: "bg-[#0097a7]", fg: "text-primary-foreground", abbr: "G", cardBg: "bg-[#ecfafc] hover:bg-[#dcf4f8] dark:bg-[#0f2629] dark:hover:bg-[#153338]" },
  { match: /bpi/i, bg: "bg-[#c62828]", fg: "text-primary-foreground", abbr: "B", cardBg: "bg-[#fff0f1] hover:bg-[#ffe1e3] dark:bg-[#2b1416] dark:hover:bg-[#381b1e]" },
  { match: /bdo/i, bg: "bg-[#0033a0]", fg: "text-primary-foreground", abbr: "B", cardBg: "bg-[#eff3ff] hover:bg-[#e0e8ff] dark:bg-[#121a30] dark:hover:bg-[#182340]" },
  { match: /unionbank|ub/i, bg: "bg-[#ef6c00]", fg: "text-primary-foreground", abbr: "U", cardBg: "bg-[#fff5eb] hover:bg-[#ffe8d4] dark:bg-[#2a1c10] dark:hover:bg-[#362415]" },
  { match: /cash/i, bg: "bg-[#2e7d32]", fg: "text-primary-foreground", abbr: "C", cardBg: "bg-[#eef7ef] hover:bg-[#dfefdf] dark:bg-[#132615] dark:hover:bg-[#19331c]" },
  { match: /shopee/i, bg: "bg-[#ee4d2d]", fg: "text-primary-foreground", abbr: "S", cardBg: "bg-[#fff1ee] hover:bg-[#ffe2dc] dark:bg-[#2b1612] dark:hover:bg-[#381d18]" },
  { match: /payroll/i, bg: "bg-[#6b21a8]", fg: "text-primary-foreground", abbr: "P", cardBg: "bg-[#f6efff] hover:bg-[#ede0ff] dark:bg-[#221430] dark:hover:bg-[#2d1a40]" },
];

export function getSourceCardClass(name: string): string {
  const matched = SOURCE_COLOR_MAP.find((item) => item.match.test(name));
  return matched ? matched.cardBg : "bg-secondary hover:bg-accent";
}

export function SourceAvatar({ name, size = "md" }: { name: string; size?: "xs" | "sm" | "md" }) {
  const matched = SOURCE_COLOR_MAP.find((item) => item.match.test(name));
  const abbr =
    matched?.abbr ||
    name
      .trim()
      .charAt(0)
      .toUpperCase() ||
    "?";

  const sizeCls =
    size === "xs"
      ? "size-6 text-xs"
      : size === "sm"
        ? "size-7 text-xs"
        : "size-9 text-sm";

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${sizeCls} ${
        matched ? `${matched.bg} ${matched.fg}` : "bg-secondary text-foreground"
      }`}
    >
      {abbr}
    </span>
  );
}

export const BUCKET_COLOR_KEYS = {
  needs: "__bucket_needs__",
  wants: "__bucket_wants__",
} as const;

export const DEFAULT_BUCKET_COLORS: Record<BudgetBucket, CategoryColorKey> = {
  needs: "blue",
  wants: "purple",
};

export function resolveBucketColors(
  categoryStyles?: CategoryStylesMap,
): Record<BudgetBucket, CategoryColorKey> {
  const needsRaw = categoryStyles?.[BUCKET_COLOR_KEYS.needs]?.color;
  const wantsRaw = categoryStyles?.[BUCKET_COLOR_KEYS.wants]?.color;
  return {
    needs:
      needsRaw && VALID_COLORS.has(needsRaw)
        ? (needsRaw as CategoryColorKey)
        : DEFAULT_BUCKET_COLORS.needs,
    wants:
      wantsRaw && VALID_COLORS.has(wantsRaw)
        ? (wantsRaw as CategoryColorKey)
        : DEFAULT_BUCKET_COLORS.wants,
  };
}

export function resolveCategoryBucket(
  category: string,
  categoryStyles?: CategoryStylesMap,
): BudgetBucket {
  const key = category.trim().toLowerCase();
  const explicit = categoryStyles?.[key]?.bucket;
  if (explicit === "needs" || explicit === "wants") return explicit;
  if (
    /grocer|bill|utilit|rent|internet|wifi|phone|transport|commute|fuel|health|medic|household|loan|electric|water/i.test(
      key,
    )
  ) {
    return "needs";
  }
  return "wants";
}

